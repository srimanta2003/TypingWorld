import crypto from 'crypto';

export function getPaymentGatewayStatus() {
  const razorpayConfigured = Boolean(
    process.env['RAZORPAY_KEY_ID'] && process.env['RAZORPAY_KEY_SECRET'],
  );
  const stripeConfigured = Boolean(
    process.env['STRIPE_SECRET_KEY'] && process.env['STRIPE_WEBHOOK_SECRET'],
  );
  return {
    razorpay: {
      configured: razorpayConfigured,
      keyId: razorpayConfigured ? process.env['RAZORPAY_KEY_ID'] : null,
      webhookConfigured: Boolean(process.env['RAZORPAY_WEBHOOK_SECRET']),
    },
    stripe: {
      configured: stripeConfigured,
      webhookConfigured: Boolean(process.env['STRIPE_WEBHOOK_SECRET']),
    },
  };
}

export async function createRazorpayOrder(params: {
  amountInPaise: number;
  currency: string;
  receipt: string;
  notes: Record<string, string>;
}): Promise<{ id: string; amount: number; currency: string; keyId: string }> {
  const keyId = process.env['RAZORPAY_KEY_ID'];
  const keySecret = process.env['RAZORPAY_KEY_SECRET'];
  if (!keyId || !keySecret) {
    throw Object.assign(
      new Error('Razorpay credentials are not configured on the server yet. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings > Secrets to enable live checkout.'),
      { statusCode: 503, code: 'PAYMENT_NOT_CONFIGURED' },
    );
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: params.amountInPaise,
      currency: params.currency,
      receipt: params.receipt,
      notes: params.notes,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    console.error('Razorpay order creation failed:', res.status, body);
    throw Object.assign(new Error('Failed to create Razorpay payment order.'), { statusCode: 502 });
  }

  const order = (await res.json()) as { id: string; amount: number; currency: string };
  return { ...order, keyId };
}

export function verifyRazorpayPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const keySecret = process.env['RAZORPAY_KEY_SECRET'];
  if (!keySecret || !params.signature || !params.orderId || !params.paymentId) return false;
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(params.signature, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyRazorpayWebhookSignature(rawBody: string, signature: string): boolean {
  const webhookSecret = process.env['RAZORPAY_WEBHOOK_SECRET'];
  if (!webhookSecret || !signature) return false;
  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function createStripeCheckoutSession(params: {
  amountInInr: number;
  billingCycle: 'monthly' | 'yearly';
  customerEmail: string;
  orderId: string;
  appUrl: string;
  userId: number;
}): Promise<{ id: string; url: string }> {
  const secretKey = process.env['STRIPE_SECRET_KEY'];
  if (!secretKey) {
    throw Object.assign(
      new Error('Stripe credentials are not configured on the server yet. Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in Settings > Secrets to enable Stripe checkout.'),
      { statusCode: 503, code: 'PAYMENT_NOT_CONFIGURED' },
    );
  }

  const form = new URLSearchParams();
  form.set('mode', 'payment');
  form.set('success_url', `${params.appUrl}/pricing?status=pending&provider=stripe&ref=${encodeURIComponent(params.orderId)}`);
  form.set('cancel_url', `${params.appUrl}/pricing?status=cancelled`);
  form.set('customer_email', params.customerEmail);
  form.set('client_reference_id', params.orderId);
  form.set('metadata[orderId]', params.orderId);
  form.set('metadata[userId]', String(params.userId));
  form.set('metadata[billingCycle]', params.billingCycle);
  form.set('line_items[0][quantity]', '1');
  form.set('line_items[0][price_data][currency]', 'inr');
  form.set('line_items[0][price_data][unit_amount]', String(params.amountInInr * 100));
  form.set('line_items[0][price_data][product_data][name]', `TypingWorld Pro (${params.billingCycle})`);

  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form.toString(),
  });

  if (!res.ok) {
    const body = await res.text();
    console.error('Stripe checkout creation failed:', res.status, body);
    throw Object.assign(new Error('Failed to create Stripe checkout session.'), { statusCode: 502 });
  }

  const session = (await res.json()) as { id: string; url: string };
  return session;
}

export function verifyStripeWebhookSignature(rawBody: string, sigHeader: string): boolean {
  const secret = process.env['STRIPE_WEBHOOK_SECRET'];
  if (!secret || !sigHeader) return false;
  const parts = Object.fromEntries(
    sigHeader.split(',').map((pair) => {
      const idx = pair.indexOf('=');
      return idx > -1 ? [pair.slice(0, idx).trim(), pair.slice(idx + 1).trim()] : [pair, ''];
    }),
  );
  const timestamp = parts['t'];
  const v1 = parts['v1'];
  if (!timestamp || !v1) return false;
  // Guard against replay attacks older than 5 minutes
  const ageSeconds = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
  if (!Number.isFinite(ageSeconds) || ageSeconds > 300) return false;

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(v1, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
