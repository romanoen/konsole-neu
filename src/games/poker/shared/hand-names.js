import { t } from '@console/i18n';
import { describe } from './rules.js';

/** The hand as text, for example "Paar Damen" */
export function handName(value) {
  const { hand, first, second } = describe(value);
  return t(`hands.${hand}`, {
    card: t('ranks.one')[first],
    cards: t('ranks.many')[first],
    others: t('ranks.many')[second],
  });
}
