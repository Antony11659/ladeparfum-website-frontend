export const businessContacts = {
  telegramCommunity: { url: 'https://t.me/LaDePurfum', username: '@LaDePurfum' },
  telegramSupport: { url: 'https://t.me/dmitry_sellerov', username: '@dmitry_sellerov' },
  maxSupport: { url: 'https://max.ru/u/f9LHodD0cOKnUwU8s3I3YEBkuznsvLIi7_zEeFfRbwXqJsr0YkeRSoMkL8g' },
  phone: { number: '+79771558524', display: '+7 (977) 155-85-24' },
}

const yandexOrganizationId = '32720818924'
const yandexListingUrl = `https://yandex.com/maps/org/maslyanaya_parfyumeriya/${yandexOrganizationId}/`

export const physicalStore = {
  name: 'La De Parfum',
  address: 'Москва, Малая Филёвская улица, 8к2',
  shortAddress: 'Москва, Малая Филёвская ул., 8к2',
  metro: 'Филёвский парк',
  hours: '09:00–21:00',
  listingUrl: yandexListingUrl,
  reviewsUrl: `${yandexListingUrl}reviews/`,
  mapUrl: `https://yandex.com/map-widget/v1/?ll=37.476868%2C55.739363&mode=search&oid=${yandexOrganizationId}&ol=biz&z=16&lang=ru_RU`,
  directionsUrl: 'https://yandex.com/maps/?mode=routes&rtext=~55.739363%2C37.476868',
}

export const productDeclaration = {
  number: 'ЕАЭС N RU Д-RU.РА05.В.87662/26',
  registryUrl: 'https://pub.fsa.gov.ru/rds/declaration',
}
