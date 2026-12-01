import previewBakeryImg from '@/features/vendor-dashboard/preview-bakery.jpg'

export type PreviewProduct = {
  id: string
  storeId: string
  title: string
  storeName: string
  ownerName: string
  category: string
  originalPrice: number
  price: number
  quantityAvailable: number
  reservedCount: number
  pickupDate: string
  pickupWindow: string
  cancelDeadline: string
  address: string
  allergens: string
  imageUrl: string
  isActive: boolean
}

export type PreviewOrder = {
  id: string
  customerId: string
  customerName: string
  offerId: string
  offerTitle: string
  storeId: string
  storeName: string
  ownerName: string
  quantity: number
  unitPrice: number
  originalTotal: number
  totalAmount: number
  dateLabel: string
  pickupWindow: string
  address: string
  paymentStatus: string
  deliveryStatus: string
  cancelDeadline: string
  status: 'active' | 'completed' | 'cancelled'
  statusLabel: string
}

export type PreviewCustomer = {
  id: string
  name: string
  phone: string
  registeredAt: string
  isActive: boolean
  activeReservations: number
  reservationValue: number
}

export const PREVIEW_CUSTOMERS: PreviewCustomer[] = [
  {
    id: 'cust-1',
    name: 'نگار محمدی',
    phone: '09357642186',
    registeredAt: '۲۵ مهر ۱۴۰۵',
    isActive: true,
    activeReservations: 1,
    reservationValue: 80000,
  },
  {
    id: 'cust-2',
    name: 'لیلا علیزاده',
    phone: '09123456789',
    registeredAt: '۲۵ مهر ۱۴۰۵',
    isActive: true,
    activeReservations: 1,
    reservationValue: 40000,
  },
]

export const PREVIEW_PRODUCTS: PreviewProduct[] = [
  {
    id: 'offer-1',
    storeId: 'store-1',
    title: 'بستهٔ غافلگیری نانوایی',
    storeName: 'نان صبحگاهی',
    ownerName: 'آیدا کریمی',
    category: 'نانوایی',
    originalPrice: 115000,
    price: 40000,
    quantityAvailable: 3,
    reservedCount: 3,
    pickupDate: '۲۷ مهر ۱۴۰۵',
    pickupWindow: '۱۸:۰۰–۱۹:۰۰',
    cancelDeadline: '۱۶:۰۰',
    address: 'خیابان ولیعصر، پلاک ۱۲',
    allergens: 'نامشخص',
    imageUrl: previewBakeryImg,
    isActive: true,
  },
  {
    id: 'offer-2',
    storeId: 'store-2',
    title: 'بستهٔ شیرینی و کیک روز',
    storeName: 'قنادی بهار',
    ownerName: 'سمیرا محمدی',
    category: 'قنادی',
    originalPrice: 150000,
    price: 65000,
    quantityAvailable: 2,
    reservedCount: 1,
    pickupDate: '۲۷ مهر ۱۴۰۵',
    pickupWindow: '۱۹:۳۰–۲۰:۳۰',
    cancelDeadline: '۱۷:۳۰',
    address: 'خیابان شریعتی، پلاک ۲۴',
    allergens: 'گلوتن، لبنیات',
    imageUrl: previewBakeryImg,
    isActive: false,
  },
]

export const PREVIEW_ORDERS: PreviewOrder[] = [
  {
    id: 'order-1',
    customerId: 'cust-1',
    customerName: 'نگار محمدی',
    offerId: 'offer-1',
    offerTitle: 'بستهٔ غافلگیری نانوایی',
    storeId: 'store-1',
    storeName: 'نان صبحگاهی',
    ownerName: 'آیدا کریمی',
    quantity: 2,
    unitPrice: 40000,
    originalTotal: 230000,
    totalAmount: 80000,
    dateLabel: '۲۷ مهر ۱۴۰۵',
    pickupWindow: '۱۸:۰۰–۱۹:۰۰',
    address: 'خیابان ولیعصر، پلاک ۱۲',
    paymentStatus: 'دریافت نشده',
    deliveryStatus: 'تکمیل نشده',
    cancelDeadline: '۱۶:۰۰',
    status: 'active',
    statusLabel: 'فعال',
  },
  {
    id: 'order-2',
    customerId: 'cust-2',
    customerName: 'لیلا علیزاده',
    offerId: 'offer-1',
    offerTitle: 'بستهٔ غافلگیری نانوایی',
    storeId: 'store-1',
    storeName: 'نان صبحگاهی',
    ownerName: 'آیدا کریمی',
    quantity: 1,
    unitPrice: 40000,
    originalTotal: 115000,
    totalAmount: 40000,
    dateLabel: '۲۷ مهر ۱۴۰۵',
    pickupWindow: '۱۸:۰۰–۱۹:۰۰',
    address: 'خیابان ولیعصر، پلاک ۱۲',
    paymentStatus: 'پرداخت‌شده',
    deliveryStatus: 'در انتظار تحویل',
    cancelDeadline: '۱۶:۰۰',
    status: 'active',
    statusLabel: 'فعال',
  },
]
