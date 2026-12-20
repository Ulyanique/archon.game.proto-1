// Совместимый фасад: цены, состояние кассы и порядок сделок сохранены.
export { shopStock, scarcityFor } from './trade/stock'
export { SHOP_FACTION, shopPrice } from './trade/pricing'
export { shopCash, setShopCash } from './trade/cash'
export { buyItem } from './trade/buy'
export { sellItem } from './trade/sell'
