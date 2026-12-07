-- Pool Shed 041 rollback: remove invoicing per shipment. Invoices already posted stay in the ledger untouched
-- (they are ordinary sales invoices; the final invoice still takes them off). Only the new functions go.
begin;
drop function if exists public.ps_sales_shipment_invoice_create(text, jsonb);
drop function if exists public.ps_shipment_invoice_preview(text, text);
drop function if exists public.ps_shipments_to_invoice(text);
drop function if exists public.ps_shipment_invoice_lines(text, text);
drop function if exists public.ps_order_shipment_invoices(text, text);
drop function if exists public.ps_order_line_non_stock(text, jsonb);
commit;
