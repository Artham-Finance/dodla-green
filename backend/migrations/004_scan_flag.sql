-- Whether a purchase or invoice was filled in by reading a photo of the bill
-- (OCR) and then checked by the supplier, as the prototype records (ocr: true;
-- shown as "Entry · Scanned" / "Typed" on Dodla's invoice sheet).
alter table purchases add column scanned boolean not null default false;
alter table invoices  add column scanned boolean not null default false;
