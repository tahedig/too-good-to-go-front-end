import type { ListingStatus } from '@/components/ui/StatusBadge'

export type StatusMeta = {
  label: string
  className: string
  badgeStatus?: ListingStatus
}

const NEUTRAL_BADGE = 'bg-surface-secondary text-text-secondary'
const SUCCESS_BADGE = 'bg-surface-sage text-success'
const PRIMARY_BADGE = 'bg-surface-sage text-primary'
const WARNING_BADGE = 'bg-warning-subtle text-warning'
const ERROR_BADGE = 'bg-error-subtle text-error'

export const ORDER_STATUS_META: Record<string, StatusMeta> = {
  pending_payment: { label: 'در انتظار پرداخت', className: WARNING_BADGE, badgeStatus: 'pending' },
  paid: { label: 'پرداخت‌شده', className: SUCCESS_BADGE, badgeStatus: 'approved' },
  ready: { label: 'آماده تحویل', className: SUCCESS_BADGE, badgeStatus: 'approved' },
  completed: { label: 'تحویل‌شده', className: PRIMARY_BADGE, badgeStatus: 'approved' },
  cancelled: { label: 'لغوشده', className: ERROR_BADGE, badgeStatus: 'rejected' },
  expired: { label: 'منقضی‌شده', className: NEUTRAL_BADGE, badgeStatus: 'inactive' },
  no_show: { label: 'عدم مراجعه', className: ERROR_BADGE, badgeStatus: 'inactive' },
}

export const PAYMENT_STATUS_META: Record<string, StatusMeta> = {
  initiated: { label: 'در انتظار پرداخت', className: WARNING_BADGE },
  succeeded: { label: 'پرداخت موفق', className: SUCCESS_BADGE },
  failed: { label: 'پرداخت ناموفق', className: ERROR_BADGE },
}

export const DELIVERY_STATUS_META: Record<string, StatusMeta> = {
  pending: { label: 'در انتظار تحویل', className: WARNING_BADGE },
  ready_for_pickup: { label: 'آماده تحویل', className: SUCCESS_BADGE },
  delivered: { label: 'تحویل‌شده', className: PRIMARY_BADGE },
  not_delivered: { label: 'تحویل نشده', className: ERROR_BADGE },
}

export const OFFER_STATUS_META: Record<string, StatusMeta> = {
  active: { label: 'فعال', className: SUCCESS_BADGE },
  published: { label: 'فعال', className: SUCCESS_BADGE },
  inactive: { label: 'غیرفعال', className: ERROR_BADGE },
  sold_out: { label: 'اتمام موجودی', className: WARNING_BADGE },
  expired: { label: 'منقضی‌شده', className: NEUTRAL_BADGE },
}

export const SUBSCRIPTION_STATUS_META: Record<string, StatusMeta> = {
  active: { label: 'فعال', className: SUCCESS_BADGE },
  pending: { label: 'در انتظار بررسی', className: WARNING_BADGE },
  pending_review: { label: 'در انتظار بررسی', className: WARNING_BADGE },
  pending_upgrade: { label: 'در انتظار ارتقا', className: WARNING_BADGE },
  expired: { label: 'منقضی‌شده', className: NEUTRAL_BADGE },
  cancelled: { label: 'لغوشده', className: ERROR_BADGE },
  rejected: { label: 'ردشده', className: ERROR_BADGE },
}

export const TRANSACTION_STATUS_META: Record<string, StatusMeta> = {
  pending: { label: 'در انتظار', className: WARNING_BADGE },
  pending_review: { label: 'در انتظار بررسی', className: WARNING_BADGE },
  initiated: { label: 'آغازشده', className: WARNING_BADGE },
  active: { label: 'فعال', className: SUCCESS_BADGE },
  approved: { label: 'تأییدشده', className: PRIMARY_BADGE },
  paid: { label: 'پرداخت‌شده', className: SUCCESS_BADGE },
  succeeded: { label: 'موفق', className: SUCCESS_BADGE },
  completed: { label: 'تکمیل‌شده', className: SUCCESS_BADGE },
  settled: { label: 'تسویه‌شده', className: PRIMARY_BADGE },
  failed: { label: 'ناموفق', className: ERROR_BADGE },
  rejected: { label: 'ردشده', className: ERROR_BADGE },
  expired: { label: 'منقضی‌شده', className: NEUTRAL_BADGE },
  refunded: { label: 'بازگشت‌داده‌شده', className: NEUTRAL_BADGE },
  cancelled: { label: 'لغوشده', className: ERROR_BADGE },
}

export const TRANSACTION_TYPE_LABELS: Record<string, string> = {
  order: 'سفارش',
  reservation: 'رزرو',
  payment: 'پرداخت',
  subscription: 'اشتراک',
  commission: 'کمیسیون',
  payout: 'تسویه',
  settlement: 'تسویه',
  refund: 'بازگشت وجه',
}

export const SETTLEMENT_STATUS_META: Record<string, StatusMeta> = {
  pending: { label: 'در انتظار بررسی', className: WARNING_BADGE },
  approved: { label: 'تأییدشده', className: PRIMARY_BADGE },
  paid: { label: 'پرداخت‌شده', className: SUCCESS_BADGE },
  completed: { label: 'تکمیل‌شده', className: SUCCESS_BADGE },
  rejected: { label: 'ردشده', className: ERROR_BADGE },
}

export const SUPPORT_STATUS_META: Record<string, StatusMeta> = {
  open: { label: 'باز', className: ERROR_BADGE },
  in_progress: { label: 'در حال بررسی', className: WARNING_BADGE },
  resolved: { label: 'بسته‌شده', className: SUCCESS_BADGE },
}

export const CUSTOMER_STATUS_META: Record<string, StatusMeta> = {
  active: { label: 'فعال', className: SUCCESS_BADGE },
  suspended: { label: 'تعلیق‌شده', className: ERROR_BADGE },
  inactive: { label: 'غیرفعال', className: ERROR_BADGE },
}

export const ACTIVITY_ACTION_LABELS: Record<string, string> = {
  approve_vendor: 'تأیید فروشنده',
  reject_vendor: 'رد درخواست فروشنده',
  suspend_vendor: 'تعلیق فروشنده',
  reactivate_vendor: 'رفع تعلیق فروشنده',
  update_store: 'ویرایش فروشگاه',
  update_store_status: 'تغییر وضعیت فروشگاه',
  update_offer_status: 'تغییر وضعیت محصول',
  create_plan: 'ایجاد طرح',
  update_plan: 'ویرایش طرح',
  deactivate_plan: 'غیرفعال‌سازی طرح',
  update_commission: 'به‌روزرسانی کمیسیون',
  approve_subscription_upgrade: 'تأیید ارتقای اشتراک',
  approve_settlement: 'تأیید تسویه',
  reject_settlement: 'رد تسویه',
  complete_settlement: 'تکمیل تسویه',
  reply_ticket: 'پاسخ به تیکت',
  update_settings: 'به‌روزرسانی تنظیمات',
  'store.approve': 'تأیید فروشگاه',
  'store.reject': 'رد درخواست فروشگاه',
  'store.suspend': 'تعلیق فروشگاه',
  'store.reactivate': 'رفع تعلیق فروشگاه',
  'store.update': 'ویرایش فروشگاه',
  'store.status_update': 'تغییر وضعیت فروشگاه',
  'offer.status_update': 'تغییر وضعیت محصول',
  'plan.create': 'ایجاد طرح',
  'plan.update': 'ویرایش طرح',
  'plan.deactivate': 'غیرفعال‌سازی طرح',
  'commission.update': 'به‌روزرسانی کمیسیون',
  'subscription.approve': 'تأیید اشتراک',
  'subscription.reject': 'رد اشتراک',
  'subscription.cancel': 'لغو اشتراک',
  'settlement.approve': 'تأیید تسویه',
  'settlement.reject': 'رد تسویه',
  'settlement.complete': 'تکمیل تسویه',
  'ticket.reply': 'پاسخ به تیکت',
  'settings.update': 'به‌روزرسانی تنظیمات',
  'comment_report.review': 'بررسی گزارش دیدگاه',
}

export const ACTIVITY_ENTITY_LABELS: Record<string, string> = {
  vendor: 'فروشنده',
  store: 'فروشگاه',
  offer: 'محصول',
  order: 'سفارش',
  reservation: 'رزرو',
  customer: 'مشتری',
  plan: 'طرح اشتراک',
  subscription_plan: 'طرح اشتراک',
  commission: 'کمیسیون',
  category_commission_overrides: 'کمیسیون دسته‌بندی‌ها',
  subscription: 'اشتراک',
  vendor_subscription: 'اشتراک فروشنده',
  settlement: 'تسویه',
  payout_request: 'درخواست تسویه',
  ticket: 'تیکت پشتیبانی',
  support_ticket: 'تیکت پشتیبانی',
  settings: 'تنظیمات',
  comment_report: 'گزارش دیدگاه',
}

export function getOrderStatusMeta(status: string): StatusMeta {
  return ORDER_STATUS_META[status] ?? { label: 'نامشخص', className: NEUTRAL_BADGE, badgeStatus: 'pending' }
}

export function getPaymentStatusMeta(status: string | null | undefined): StatusMeta {
  if (!status) return { label: 'ثبت نشده', className: NEUTRAL_BADGE }
  return PAYMENT_STATUS_META[status] ?? { label: 'نامشخص', className: NEUTRAL_BADGE }
}

export function getDeliveryStatusMeta(status: string | null | undefined): StatusMeta {
  if (!status) return { label: 'نامشخص', className: NEUTRAL_BADGE }
  return DELIVERY_STATUS_META[status] ?? { label: 'نامشخص', className: NEUTRAL_BADGE }
}

export function getOfferStatusMeta(status: string | null | undefined, isActive?: boolean): StatusMeta {
  if (status && OFFER_STATUS_META[status]) return OFFER_STATUS_META[status]
  if (isActive === false) return OFFER_STATUS_META.inactive
  if (isActive === true) return OFFER_STATUS_META.active
  return { label: 'نامشخص', className: NEUTRAL_BADGE }
}

export function getSubscriptionStatusMeta(status: string | null | undefined): StatusMeta {
  if (!status) return { label: 'بدون اشتراک', className: NEUTRAL_BADGE }
  return SUBSCRIPTION_STATUS_META[status] ?? { label: 'نامشخص', className: NEUTRAL_BADGE }
}

export function getTransactionStatusMeta(status: string | null | undefined): StatusMeta {
  if (!status) return { label: 'نامشخص', className: NEUTRAL_BADGE }
  return TRANSACTION_STATUS_META[status] ?? { label: 'نامشخص', className: NEUTRAL_BADGE }
}

export function getTransactionTypeLabel(type: string | null | undefined): string {
  if (!type) return 'تراکنش'
  return TRANSACTION_TYPE_LABELS[type] ?? 'تراکنش'
}

export function getSettlementStatusMeta(status: string | null | undefined): StatusMeta {
  if (!status) return { label: 'نامشخص', className: NEUTRAL_BADGE }
  return SETTLEMENT_STATUS_META[status] ?? { label: 'نامشخص', className: NEUTRAL_BADGE }
}

export function getCustomerStatusMeta(status: string | null | undefined, isActive?: boolean): StatusMeta {
  if (status && CUSTOMER_STATUS_META[status]) return CUSTOMER_STATUS_META[status]
  if (isActive === false) return CUSTOMER_STATUS_META.suspended
  return CUSTOMER_STATUS_META.active
}

export function getActivityActionLabel(action: string | null | undefined): string {
  if (!action) return 'عملیات مدیریت'
  return ACTIVITY_ACTION_LABELS[action] ?? action.replace(/_/g, ' ')
}

export function getActivityEntityLabel(entityType: string | null | undefined): string {
  if (!entityType) return ''
  return ACTIVITY_ENTITY_LABELS[entityType] ?? entityType.replace(/_/g, ' ')
}
