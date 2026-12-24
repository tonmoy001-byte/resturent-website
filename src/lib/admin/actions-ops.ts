"use server";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db/client";
import { canTransition, type OrderStatus } from "@/lib/orders/service";
import { heldCovers, validateSlot } from "@/lib/reservations/availability";
import { getReservationSettings } from "@/lib/reservations/repository";
import { canTransitionReservation, type ReservationStatus } from "@/lib/reservations/service";
import { AdminError, audit, guardMutation, runAction, type ActionResult } from "./guard";
import { canSetPaymentStatus, shouldAutoMarkCodPaid, type PaymentStatus } from "./logic";
import { hoursSchema, reservationEditSchema, tableSchema } from "./validation";

function parse<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: { message: string }[] } } }, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) throw new AdminError("validation", r.error.issues[0]?.message ?? "Check the form and try again.");
  return r.data;
}

/* Orders */
export async function updateOrderStatus(
  csrf: string, orderId: string, next: string, reason = "",
): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("orders.update", csrf);
    const db = getDb();
    const result = await db.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } },
      });
      if (!order) throw new AdminError("not_found", "Order not found.");
      const from = order.status as OrderStatus;
      const to = next as OrderStatus;
      if (!canTransition(from, to))
        throw new AdminError("transition", `Order cannot move from ${from} to ${to}.`);
      if (to === "CANCELLED" && !reason.trim())
        throw new AdminError("reason", "Please give a cancellation reason.");
      await tx.order.update({ where: { id: orderId }, data: { status: to } });
      let codPaid = false;
      const payment = order.payments[0];
      if (payment && shouldAutoMarkCodPaid(payment.method, payment.status, to)) {
        await tx.payment.update({ where: { id: payment.id }, data: { status: "PAID", paidAt: new Date() } });
        codPaid = true;
      }
      await audit(tx, user.id, "order.status", "Order", orderId, {
        orderNumber: order.orderNumber, from, to,
        ...(reason.trim() ? { reason: reason.trim().slice(0, 300) } : {}),
        ...(codPaid ? { codMarkedPaid: true } : {}),
      });
      return { orderNumber: order.orderNumber, codPaid };
    });
    revalidatePath("/admin/orders"); revalidatePath(`/admin/orders/${orderId}`); revalidatePath("/admin");
    return { ok: true, message: `Order ${result.orderNumber} → ${next.replaceAll("_", " ")}${result.codPaid ? " · COD marked paid" : ""}.` };
  });
}

export async function updatePaymentStatus(
  csrf: string, orderId: string, paymentId: string, next: string, reason = "",
): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("orders.payment", csrf);
    const db = getDb();
    await db.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({ where: { id: paymentId } });
      if (!payment || payment.orderId !== orderId) throw new AdminError("not_found", "Payment not found.");
      const check = canSetPaymentStatus(payment.method, payment.status as PaymentStatus, next as PaymentStatus);
      if (!check.ok) throw new AdminError("payment_rule", check.reason ?? "That payment change is not allowed.");
      if ((next === "REFUNDED" || next === "PARTIALLY_REFUNDED") && !reason.trim())
        throw new AdminError("reason", "Please record a refund reason.");
      await tx.payment.update({
        where: { id: paymentId },
        data: {
          status: next as PaymentStatus,
          paidAt: next === "PAID" ? new Date() : payment.paidAt,
          providerPayload: reason.trim()
            ? { ...((payment.providerPayload as object) ?? {}), adminNote: reason.trim().slice(0, 300), adminNoteBy: user.email }
            : payment.providerPayload ?? undefined,
        },
      });
      await audit(tx, user.id, "payment.status", "Payment", paymentId, {
        orderId, method: payment.method, from: payment.status, to: next,
        ...(reason.trim() ? { reason: reason.trim().slice(0, 300) } : {}),
      });
    });
    revalidatePath("/admin/orders"); revalidatePath(`/admin/orders/${orderId}`); revalidatePath("/admin");
    return { ok: true, message: `Payment marked ${next.replaceAll("_", " ")}.` };
  });
}

/* Reservations */
export async function updateReservationStatus(
  csrf: string, id: string, next: string, reason = "",
): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("reservations.update", csrf);
    const db = getDb();
    const result = await db.$transaction(async (tx) => {
      const row = await tx.reservation.findUnique({ where: { id } });
      if (!row) throw new AdminError("not_found", "Reservation not found.");
      const from = row.status as ReservationStatus;
      const to = next as ReservationStatus;
      if (!canTransitionReservation(from, to))
        throw new AdminError("transition", `Reservation cannot move from ${from} to ${to}.`);
      if ((to === "REJECTED" || to === "CANCELLED") && !reason.trim())
        throw new AdminError("reason", "Please give a reason (kept in the audit log).");
      await tx.reservation.update({ where: { id }, data: { status: to } });
      await audit(tx, user.id, "reservation.status", "Reservation", id, {
        reference: row.reference, from, to,
        ...(reason.trim() ? { reason: reason.trim().slice(0, 300) } : {}),
      });
      return row.reference;
    });
    revalidatePath("/admin/reservations"); revalidatePath("/admin");
    return { ok: true, message: `Reservation ${result} → ${next}.` };
  });
}

/** Edit date/time/guests/table with capacity recheck inside the transaction. */
export async function editReservation(csrf: string, id: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("reservations.update", csrf);
    const data = parse(reservationEditSchema, input);
    const settings = await getReservationSettings();
    // Admin edits may exceed the online guest cap / lead time, but the slot
    // must still be a real seating within opening hours.
    const relaxed = { ...settings, leadTimeMinutes: 0, maxGuestsOnline: 200, advanceWindowDays: 365 };
    const slot = validateSlot(relaxed, data.date, data.time, data.guests);
    if (!slot.ok) throw new AdminError("slot", slot.message);
    const db = getDb();
    const reference = await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`food-park-reservations-${data.date}`}))`;
      const current = await tx.reservation.findUnique({ where: { id } });
      if (!current) throw new AdminError("not_found", "Reservation not found.");
      if (["COMPLETED", "CANCELLED", "REJECTED"].includes(current.status))
        throw new AdminError("transition", "Finished reservations cannot be edited.");
      const overlapping = await tx.reservation.findMany({
        where: {
          id: { not: id },
          status: { in: ["PENDING", "CONFIRMED", "SEATED"] },
          startsAt: { lt: slot.endsAt }, endsAt: { gt: slot.startsAt },
        },
        select: { startsAt: true, endsAt: true, guests: true, status: true },
      });
      const held = heldCovers(
        overlapping.filter((r) => r.startsAt && r.endsAt)
          .map((r) => ({ startsAt: r.startsAt!, endsAt: r.endsAt!, guests: r.guests, status: r.status })),
        slot.startsAt, slot.endsAt);
      if (held + data.guests > settings.capacityPerSlot)
        throw new AdminError("capacity", `That seating would overbook: ${held} covers already held, capacity ${settings.capacityPerSlot}.`);
      await tx.reservation.update({
        where: { id },
        data: {
          date: new Date(`${data.date}T00:00:00Z`), time: data.time,
          startsAt: slot.startsAt, endsAt: slot.endsAt, guests: data.guests,
          occasion: data.occasion || null, specialRequests: data.specialRequests || null,
          tableId: data.tableId || null,
        },
      });
      await audit(tx, user.id, "reservation.edited", "Reservation", id, {
        reference: current.reference, date: data.date, time: data.time, guests: data.guests,
      });
      return current.reference;
    }, { isolationLevel: "Serializable" });
    revalidatePath("/admin/reservations");
    return { ok: true, message: `Reservation ${reference} updated (${data.date} ${data.time}, ${data.guests} guests).` };
  });
}

/* Tables + hours (settings permission) */
export async function saveTable(csrf: string, id: string | null, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("settings.edit", csrf);
    const data = parse(tableSchema, input);
    const db = getDb();
    const saved = await db.$transaction(async (tx) => {
      const row = id
        ? await tx.restaurantTable.update({ where: { id }, data })
        : await tx.restaurantTable.create({ data });
      await audit(tx, user.id, id ? "table.updated" : "table.created", "RestaurantTable", row.id, { label: row.label, capacity: row.capacity });
      return row;
    });
    revalidatePath("/admin/reservations"); revalidatePath("/reservations");
    return { ok: true, message: `Table “${saved.label}” saved.`, id: saved.id };
  });
}
export async function deleteTable(csrf: string, id: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("settings.edit", csrf);
    const db = getDb();
    await db.$transaction(async (tx) => {
      await tx.reservation.updateMany({ where: { tableId: id }, data: { tableId: null } });
      const row = await tx.restaurantTable.delete({ where: { id } });
      await audit(tx, user.id, "table.deleted", "RestaurantTable", id, { label: row.label });
    });
    revalidatePath("/admin/reservations");
    return { ok: true, message: "Table deleted (reservations kept, unassigned)." };
  });
}
export async function saveHours(csrf: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("settings.edit", csrf);
    const data = parse(hoursSchema, input);
    const db = getDb();
    await db.$transaction(async (tx) => {
      await tx.operatingHour.upsert({
        where: { dayOfWeek: data.dayOfWeek },
        update: { opensAt: data.isClosed ? null : data.opensAt, closesAt: data.isClosed ? null : data.closesAt, isClosed: data.isClosed },
        create: { dayOfWeek: data.dayOfWeek, opensAt: data.isClosed ? null : data.opensAt, closesAt: data.isClosed ? null : data.closesAt, isClosed: data.isClosed },
      });
      await audit(tx, user.id, "hours.updated", "OperatingHour", String(data.dayOfWeek), { ...data });
    });
    revalidatePath("/admin/reservations"); revalidatePath("/reservations");
    return { ok: true, message: "Opening hours saved." };
  });
}
