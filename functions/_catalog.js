// Server-side catalogue for on-site checkout. Only items with a Stripe price the CFO has signed off are sellable.
// Prices live in Stripe (the price id), never in the browser. Add an item here when CEO, CFO and CTO sign off its price.
export const CATALOG = {
  'ai-drag-bridge': {
    name: 'Universal AI Drag Bridge',
    price: 'price_1UdUb8KxhtIfocFAMnVu1jHA', // $19 one-time, product prod_VeoDPsVTVwYmAn (already live in Stripe since Nov 2026)
    download: 'https://drive.google.com/uc?export=download&id=1dvMc3DTCVPIhfVVKscPO0ive3Xxl8YNi'
  }
};
