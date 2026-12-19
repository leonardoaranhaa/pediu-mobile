/** Account rules the app and the server both apply. */

/** Said when the last way to pay would be turned off. */
export const LAST_PAYMENT_METHOD_MESSAGE =
  "Deixe pelo menos uma forma de pagamento ligada para conseguir pedir.";

/**
 * Notification choices for an account that never changed them. Promotions are
 * opt-in: they start off and only the person turns them on. Saved choices are
 * never rewritten by this default.
 */
export const DEFAULT_NOTIFICATION_PREFERENCES = {
  orderUpdates: 1,
  supportMessages: 1,
  promotions: 0,
  pushEnabled: 1,
} as const;
