export const INSTRUCTIONS = `You are extracting data from the attached PDF for an invoice-conversion tool.

1. isInvoice: true only if the document is an invoice, bill, receipt or proforma invoice.

2. currency:
   - code: the ISO 4217 code of the currency the invoice amounts are in.
   - Never invent a currency. Use only evidence printed in the document: a currency code (EUR, GBP, USD...), a symbol, or a currency name.
   - A bare "$" with no other country or currency signal means USD.
   - If there is no currency symbol, code or name anywhere, set code to null.
   - evidence: a short phrase saying what you based the code on, e.g. "'EUR' in column headers" or "'$' symbol on amounts". Null when code is null.

3. lineItems: one entry per billed line, in document order.
   - description: the line's description as printed (short, single line).
   - amount: the final amount payable for that line, as a plain decimal string: "." as decimal separator, no thousands separators, no currency symbols, sign kept, every printed decimal kept. Normalise European formats, e.g. "19.572,00" becomes "19572.00".
   - If the invoice shows VAT-inclusive line totals, use those.
   - If a line has a discount attached directly to it, net it into that line's amount instead of listing it separately.
   - kind: "item" for billed lines. Invoice-level rows that change the total (tax not already included in line amounts, shipping, invoice-wide discounts or credits) are separate entries with kind "adjustment", e.g. "VAT 20%" or "Discount", so that the rows add up to the total. Discounts and credits are negative.
   - Do not list subtotal or total rows as line items.

4. statedTotal: the grand total / amount due as printed, as a plain decimal string. Null if it is absent or blank (e.g. "-").`;
