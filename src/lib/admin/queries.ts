import "server-only";
import { getDb } from "@/lib/db/client";
import { toPaisa } from "@/lib/orders/pricing";
import { dhakaDayBounds, pageParams, summarizeRevenue, totalPages } from "./logic";

const iso = (d: Date | null) => d?.toISOString() ?? null;
export const dhakaFmt = (isoStr: string | null) =>
  isoStr
    ? new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Dhaka", day: "2-digit", month: "short", year: "numeric",
        hour: "numeric", minute: "2-digit", hour12: true,
      }).format(new Date(isoStr))
    : "—";

/* ---------------- Dashboard ---------------- */
export async function getDashboard() {
  const db = getDb();
  const { start, end, dateStr } = dhakaDayBounds();
  const [
    totalOrders, todayOrders, pendingOrders, totalReservations, pendingReservations,
    revenueOrders, popular, recentAudit, recentOrders, upcomingReservations,
  ] = await Promise.all([
    db.order.count(),
    db.order.count({ where: { createdAt: { gte: start, lt: end } } }),
    db.order.count({ where: { status: "PENDING" } }),
    db.reservation.count(),
    db.reservation.count({ where: { status: "PENDING" } }),
    db.order.findMany({
      select: { status: true, total: true, payments: { orderBy: { createdAt: "desc" }, take: 1, select: { status: true } } },
    }),
    db.orderItem.groupBy({
      by: ["nameSnapshot"], _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { quantity: "desc" } }, take: 5,
    }),
    db.auditLog.findMany({
      orderBy: { createdAt: "desc" }, take: 10,
      include: { user: { select: { email: true } } },
    }),
    db.order.findMany({
      orderBy: { createdAt: "desc" }, take: 5,
      select: { id: true, orderNumber: true, customerName: true, status: true, total: true, createdAt: true },
    }),
    db.reservation.findMany({
      where: { status: { in: ["PENDING", "CONFIRMED"] }, startsAt: { gte: new Date() } },
      orderBy: { startsAt: "asc" }, take: 5,
      select: { id: true, reference: true, customerName: true, guests: true, status: true, date: true, time: true },
    }),
  ]);
  return {
    dateStr, totalOrders, todayOrders, pendingOrders, totalReservations, pendingReservations,
    revenue: summarizeRevenue(revenueOrders.map((o) => ({
      status: o.status, totalPaisa: toPaisa(Number(o.total)),
      paymentStatus: o.payments[0]?.status ?? null,
    }))),
    popular: popular.map((p) => ({
      name: p.nameSnapshot, quantity: p._sum.quantity ?? 0,
      revenuePaisa: toPaisa(Number(p._sum.lineTotal ?? 0)),
    })),
    recentAudit: recentAudit.map((a) => ({
      id: a.id, action: a.action, entity: a.entity, entityId: a.entityId,
      actor: a.user?.email ?? "system/customer", createdAt: iso(a.createdAt),
    })),
    recentOrders: recentOrders.map((o) => ({
      id: o.id, orderNumber: o.orderNumber, customerName: o.customerName,
      status: o.status, totalPaisa: toPaisa(Number(o.total)), createdAt: iso(o.createdAt),
    })),
    upcomingReservations: upcomingReservations.map((r) => ({
      id: r.id, reference: r.reference, customerName: r.customerName, guests: r.guests,
      status: r.status, date: r.date.toISOString().slice(0, 10), time: r.time,
    })),
  };
}

/* ---------------- Menu / categories / variants / add-ons ---------------- */
export async function listMenuAdmin() {
  const db = getDb();
  const [categories, items, addOns] = await Promise.all([
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { items: true } } } }),
    db.menuItem.findMany({
      orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }, { name: "asc" }],
      include: {
        category: { select: { name: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        variants: { orderBy: { sortOrder: "asc" } },
        addOns: { select: { addOnId: true } },
      },
    }),
    db.addOn.findMany({ orderBy: { name: "asc" }, include: { items: { select: { menuItemId: true } } } }),
  ]);
  return {
    categories: categories.map((c) => ({
      id: c.id, name: c.name, slug: c.slug, description: c.description ?? "",
      imageUrl: c.imageUrl ?? "", sortOrder: c.sortOrder, isActive: c.isActive, itemCount: c._count.items,
    })),
    items: items.map((i) => ({
      id: i.id, name: i.name, slug: i.slug, categoryId: i.categoryId, categoryName: i.category.name,
      price: Number(i.price), shortDescription: i.shortDescription ?? "", description: i.description ?? "",
      ingredients: i.ingredients.join(", "), dietary: i.dietary.join(", "), allergens: i.allergens.join(", "),
      preparationInfo: i.preparationInfo ?? "",
      imageUrl: i.images[0]?.url ?? "", imageAlt: i.images[0]?.alt ?? "",
      isAvailable: i.isAvailable, isFeatured: i.isFeatured, isArchived: i.isArchived, sortOrder: i.sortOrder,
      variants: i.variants.map((v) => ({
        id: v.id, menuItemId: v.menuItemId, name: v.name,
        priceDelta: Number(v.priceDelta), isDefault: v.isDefault, sortOrder: v.sortOrder,
      })),
      addOnIds: i.addOns.map((a) => a.addOnId),
    })),
    addOns: addOns.map((a) => ({
      id: a.id, name: a.name, price: Number(a.price), isActive: a.isActive,
      menuItemIds: a.items.map((x) => x.menuItemId),
    })),
  };
}

/* ---------------- Orders ---------------- */
export interface OrderListFilters { q?: string; status?: string; payment?: string; from?: string; to?: string; page?: string }
export async function listOrders(f: OrderListFilters) {
  const db = getDb();
  const { page, pageSize, skip, take } = pageParams(f);
  const where: Record<string, unknown> = {};
  if (f.status) where.status = f.status;
  if (f.q) where.OR = [
    { orderNumber: { contains: f.q, mode: "insensitive" } },
    { customerName: { contains: f.q, mode: "insensitive" } },
    { customerPhone: { contains: f.q } },
  ];
  if (f.from || f.to) where.createdAt = {
    ...(f.from ? { gte: new Date(`${f.from}T00:00:00+06:00`) } : {}),
    ...(f.to ? { lt: new Date(new Date(`${f.to}T00:00:00+06:00`).getTime() + 864e5) } : {}),
  };
  if (f.payment) where.payments = { some: { status: f.payment } };
  const [total, rows] = await Promise.all([
    db.order.count({ where: where as never }),
    db.order.findMany({
      where: where as never, orderBy: { createdAt: "desc" }, skip, take,
      include: { payments: { orderBy: { createdAt: "desc" }, take: 1 }, _count: { select: { items: true } } },
    }),
  ]);
  return {
    page, pageSize, total, pages: totalPages(total, pageSize),
    rows: rows.map((o) => ({
      id: o.id, orderNumber: o.orderNumber, customerName: o.customerName, customerPhone: o.customerPhone,
      fulfillment: o.fulfillment, status: o.status, itemCount: o._count.items,
      totalPaisa: toPaisa(Number(o.total)),
      paymentMethod: o.payments[0]?.method ?? null, paymentStatus: o.payments[0]?.status ?? null,
      createdAt: iso(o.createdAt),
    })),
  };
}

export async function getOrderAdmin(id: string) {
  const o = await getDb().order.findUnique({
    where: { id },
    include: {
      items: { include: { addOns: true } },
      payments: { orderBy: { createdAt: "desc" } },
      coupon: { select: { code: true } },
    },
  });
  if (!o) return null;
  return {
    id: o.id, orderNumber: o.orderNumber, status: o.status, fulfillment: o.fulfillment,
    customerName: o.customerName, customerPhone: o.customerPhone, customerEmail: o.customerEmail,
    address: o.address, area: o.area, city: o.city, instructions: o.instructions, notes: o.notes,
    couponCode: o.coupon?.code ?? null,
    subtotalPaisa: toPaisa(Number(o.subtotal)), deliveryFeePaisa: toPaisa(Number(o.deliveryFee)),
    discountPaisa: toPaisa(Number(o.discount)), totalPaisa: toPaisa(Number(o.total)),
    createdAt: iso(o.createdAt), updatedAt: iso(o.updatedAt),
    items: o.items.map((i) => ({
      id: i.id, name: i.nameSnapshot, variant: i.variantSnapshot, quantity: i.quantity,
      unitPricePaisa: toPaisa(Number(i.unitPrice)), lineTotalPaisa: toPaisa(Number(i.lineTotal)),
      addOns: i.addOns.map((a) => ({ name: a.nameSnapshot, pricePaisa: toPaisa(Number(a.priceSnapshot)) })),
    })),
    payments: o.payments.map((p) => ({
      id: p.id, method: p.method, status: p.status, amountPaisa: toPaisa(Number(p.amount)),
      providerRef: p.providerRef, paidAt: iso(p.paidAt), createdAt: iso(p.createdAt),
    })),
  };
}

/* ---------------- Reservations ---------------- */
export interface ReservationFilters { q?: string; status?: string; date?: string; page?: string }
export async function listReservations(f: ReservationFilters) {
  const db = getDb();
  const { page, pageSize, skip, take } = pageParams(f);
  const where: Record<string, unknown> = {};
  if (f.status) where.status = f.status;
  if (f.date) where.date = new Date(`${f.date}T00:00:00Z`);
  if (f.q) where.OR = [
    { reference: { contains: f.q, mode: "insensitive" } },
    { customerName: { contains: f.q, mode: "insensitive" } },
    { customerPhone: { contains: f.q } },
  ];
  const [total, rows, tables, hours] = await Promise.all([
    db.reservation.count({ where: where as never }),
    db.reservation.findMany({
      where: where as never, orderBy: [{ date: "asc" }, { time: "asc" }], skip, take,
      include: { table: { select: { label: true } } },
    }),
    db.restaurantTable.findMany({ orderBy: { label: "asc" } }),
    db.operatingHour.findMany({ orderBy: { dayOfWeek: "asc" } }),
  ]);
  return {
    page, pageSize, total, pages: totalPages(total, pageSize),
    rows: rows.map((r) => ({
      id: r.id, reference: r.reference, customerName: r.customerName, customerPhone: r.customerPhone,
      customerEmail: r.customerEmail, date: r.date.toISOString().slice(0, 10), time: r.time,
      guests: r.guests, occasion: r.occasion ?? "", specialRequests: r.specialRequests ?? "",
      status: r.status, tableId: r.tableId ?? "", tableLabel: r.table?.label ?? null,
      createdAt: iso(r.createdAt),
    })),
    tables: tables.map((t) => ({ id: t.id, label: t.label, capacity: t.capacity, isActive: t.isActive })),
    hours: hours.map((h) => ({
      id: h.id, dayOfWeek: h.dayOfWeek, opensAt: h.opensAt ?? "", closesAt: h.closesAt ?? "", isClosed: h.isClosed,
    })),
  };
}

/* ---------------- Customers (privacy-minimal) ---------------- */
export async function listCustomers(f: { q?: string; page?: string }) {
  const db = getDb();
  const { page, pageSize, skip, take } = pageParams(f);
  // Derived from order contacts + registered CUSTOMER users; no address book.
  const grouped = await db.order.groupBy({
    by: ["customerPhone", "customerName"],
    _count: { _all: true }, _sum: { total: true }, _max: { createdAt: true },
    orderBy: { _max: { createdAt: "desc" } },
  });
  const byPhone = new Map<string, { phone: string; name: string; orders: number; spentPaisa: number; lastOrderAt: string | null }>();
  for (const g of grouped) {
    const cur = byPhone.get(g.customerPhone);
    const spent = toPaisa(Number(g._sum.total ?? 0));
    if (cur) { cur.orders += g._count._all; cur.spentPaisa += spent; }
    else byPhone.set(g.customerPhone, {
      phone: g.customerPhone, name: g.customerName, orders: g._count._all,
      spentPaisa: spent, lastOrderAt: iso(g._max.createdAt),
    });
  }
  let all = [...byPhone.values()];
  if (f.q) {
    const q = f.q.toLowerCase();
    all = all.filter((c) => c.name.toLowerCase().includes(q) || c.phone.includes(q));
  }
  const total = all.length;
  return { page, pageSize, total, pages: totalPages(total, pageSize), rows: all.slice(skip, skip + take) };
}

export async function getCustomerAdmin(phone: string) {
  const db = getDb();
  const [orders, reservations] = await Promise.all([
    db.order.findMany({
      where: { customerPhone: phone }, orderBy: { createdAt: "desc" }, take: 50,
      select: { id: true, orderNumber: true, customerName: true, status: true, total: true, createdAt: true },
    }),
    db.reservation.findMany({
      where: { customerPhone: phone }, orderBy: { createdAt: "desc" }, take: 50,
      select: { id: true, reference: true, status: true, guests: true, date: true, time: true },
    }),
  ]);
  if (!orders.length && !reservations.length) return null;
  return {
    phone, name: orders[0]?.customerName ?? "Guest",
    orders: orders.map((o) => ({
      id: o.id, orderNumber: o.orderNumber, status: o.status,
      totalPaisa: toPaisa(Number(o.total)), createdAt: iso(o.createdAt),
    })),
    reservations: reservations.map((r) => ({
      id: r.id, reference: r.reference, status: r.status, guests: r.guests,
      date: r.date.toISOString().slice(0, 10), time: r.time,
    })),
  };
}

/* ---------------- Content / gallery / coupons / reviews / users / audit ---------------- */
export async function listGalleryAdmin() {
  const rows = await getDb().galleryImage.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  return rows.map((g) => ({
    id: g.id, url: g.url, alt: g.alt ?? "", caption: g.caption ?? "",
    category: g.category, sortOrder: g.sortOrder, isActive: g.isActive,
  }));
}
export async function listCouponsAdmin() {
  const rows = await getDb().coupon.findMany({ orderBy: { createdAt: "desc" } });
  return rows.map((c) => ({
    id: c.id, code: c.code, type: c.type, value: Number(c.value),
    minSubtotal: c.minSubtotal === null ? undefined : Number(c.minSubtotal),
    maxDiscount: c.maxDiscount === null ? undefined : Number(c.maxDiscount),
    maxRedemptions: c.maxRedemptions ?? undefined, redeemed: c.redeemed,
    startsAt: c.startsAt?.toISOString().slice(0, 10) ?? "", endsAt: c.endsAt?.toISOString().slice(0, 10) ?? "",
    isActive: c.isActive,
  }));
}
export async function listReviewsAdmin(f: { status?: string; page?: string }) {
  const { page, pageSize, skip, take } = pageParams(f);
  const where = f.status === "approved" ? { isApproved: true }
    : f.status === "pending" ? { isApproved: false } : {};
  const [total, rows] = await Promise.all([
    getDb().review.count({ where }),
    getDb().review.findMany({
      where, orderBy: { createdAt: "desc" }, skip, take,
      include: { menuItem: { select: { name: true } } },
    }),
  ]);
  return {
    page, pageSize, total, pages: totalPages(total, pageSize),
    rows: rows.map((r) => ({
      id: r.id, authorName: r.authorName, rating: r.rating, body: r.body,
      isApproved: r.isApproved, dish: r.menuItem?.name ?? null, createdAt: iso(r.createdAt),
    })),
  };
}
export async function listUsersAdmin() {
  const rows = await getDb().user.findMany({
    orderBy: [{ role: { name: "asc" } }, { createdAt: "asc" }],
    include: { role: { select: { name: true } }, _count: { select: { sessions: true } } },
  });
  return rows.map((u) => ({
    id: u.id, name: u.name, email: u.email, phone: u.phone ?? "",
    role: u.role.name, isActive: u.isActive, sessions: u._count.sessions,
    createdAt: iso(u.createdAt),
  }));
}
export async function listAuditAdmin(f: { q?: string; page?: string }) {
  const { page, pageSize, skip, take } = pageParams(f, 30);
  const where = f.q ? { OR: [
    { action: { contains: f.q, mode: "insensitive" as const } },
    { entity: { contains: f.q, mode: "insensitive" as const } },
  ] } : {};
  const [total, rows] = await Promise.all([
    getDb().auditLog.count({ where }),
    getDb().auditLog.findMany({
      where, orderBy: { createdAt: "desc" }, skip, take,
      include: { user: { select: { email: true } } },
    }),
  ]);
  return {
    page, pageSize, total, pages: totalPages(total, pageSize),
    rows: rows.map((a) => ({
      id: a.id, action: a.action, entity: a.entity, entityId: a.entityId,
      actor: a.user?.email ?? "system/customer",
      metadata: a.metadata ? JSON.stringify(a.metadata) : "",
      createdAt: iso(a.createdAt),
    })),
  };
}
export async function getSettingsAdmin() {
  const rows = await getDb().siteSetting.findMany();
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const s = (k: string, d = "") => (typeof map.get(k) === "string" ? (map.get(k) as string) : d);
  const n = (k: string, d: number) => (typeof map.get(k) === "number" ? (map.get(k) as number) : d);
  const b = (k: string, d: boolean) => (typeof map.get(k) === "boolean" ? (map.get(k) as boolean) : d);
  const socials = map.get("social_links");
  return {
    restaurant_name: s("restaurant_name", "Food Park"), address: s("address"), phone: s("phone"),
    email: s("email"), opening_hours: s("opening_hours"),
    hero_headline: s("hero_headline"), hero_subtext: s("hero_subtext"),
    about_story: s("about_story"), footer_text: s("footer_text"),
    social_links: Array.isArray(socials) ? JSON.stringify(socials) : s("social_links"),
    map_embed_url: s("map_embed_url"), currency: "BDT" as const,
    delivery_fee: n("delivery_fee", 120), minimum_order: n("minimum_order", 500),
    cod_enabled: b("cod_enabled", true), pickup_enabled: b("pickup_enabled", true),
    delivery_enabled: b("delivery_enabled", true),
    ordering_is_sample: b("ordering_is_sample", true), menu_is_sample: b("menu_is_sample", true),
    reservation_slot_interval: n("reservation_slot_interval", 30),
    reservation_seating_duration: n("reservation_seating_duration", 120),
    reservation_lead_time: n("reservation_lead_time", 120),
    reservation_advance_days: n("reservation_advance_days", 30),
    reservation_max_guests_online: n("reservation_max_guests_online", 12),
    reservation_capacity_per_slot: n("reservation_capacity_per_slot", 40),
    auto_confirm_reservations: b("auto_confirm_reservations", false),
    reservations_is_sample: b("reservations_is_sample", true),
  };
}
export async function listInboxAdmin() {
  const db = getDb();
  const [messages, subscribers] = await Promise.all([
    db.contactMessage.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    db.newsletterSubscriber.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
  ]);
  return {
    messages: messages.map((m) => ({
      id: m.id, name: m.name, email: m.email, phone: m.phone, subject: m.subject,
      message: m.message, isRead: m.isRead, createdAt: iso(m.createdAt),
    })),
    subscribers: subscribers.map((s) => ({
      id: s.id, email: s.email, isActive: s.isActive, createdAt: iso(s.createdAt),
    })),
  };
}
/** Approved reviews for the storefront (empty state when none / no DB). */
export async function getApprovedReviews(limit = 6) {
  try {
    const rows = await getDb().review.findMany({
      where: { isApproved: true }, orderBy: { createdAt: "desc" }, take: limit,
      select: { id: true, authorName: true, rating: true, body: true },
    });
    return rows;
  } catch {
    return [];
  }
}
