import { discountConfig } from '../server/discounts';
import type { Store } from '../server/store';

// Price and edit-revision fixtures start with an inactive campaign at revision
// zero. Runtime edits must always go through saveDiscount to invalidate orders.
export function regularPrices(store:Store) {
  const {revision,active,startsAt,endsAt,...config}=discountConfig(store);
  store.db.prepare('INSERT INTO market_discounts(revision,config) VALUES(0,?)')
    .run(JSON.stringify({...config,enabled:false}));
}
