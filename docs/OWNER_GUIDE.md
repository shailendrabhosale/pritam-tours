# Owner guide: how website enquiries reach you

Plain-language notes for the owner of Pritam Tours and Travels. Shailu looks after the technical side (see RUNBOOK.md).

## Two kinds of WhatsApp chats

**1. Trip form enquiries.** A visitor fills in the trip form and taps the button. WhatsApp opens on *their* phone with a message already written, and they tap Send. You receive it from their own number, so you can reply straight away. The message starts with a reference like `Ref: PT-1A2B3C4D` and lists the trip details.

At the same moment the website saves the same enquiry in its own database, with the same reference. If the visitor never presses Send in WhatsApp, the enquiry is still saved.

**2. Direct "WhatsApp us" chats.** The WhatsApp buttons in the header, footer, FAQ, contact section, mobile bar and on each card open a short greeting such as:

> Hello Pritam Tours and Travels, I'd like a trip quote. (via website · footer)

The words after "via website ·" tell you which button they tapped (for example `vehicle-tt_12` for the 12-seater card, or `destination-alibaug` for the Alibaug card). These chats are **not** saved by the website. They are an ordinary conversation, so ask the visitor for their trip details.

## The backup email

When you give Shailu an email address for notifications, each saved enquiry is also emailed to you. The subject looks like `New enquiry PT-1A2B3C4D · One Way · 05 Dec`, and the email ends with `Source:` (which button the visitor used). Until an address is set, no emails are sent; enquiries are still saved and still reach you on WhatsApp.

If one mobile number sends more than 3 enquiries in a day, the extra ones are saved but not emailed, so your inbox can't be flooded.

## Finding an enquiry

Shailu can show you how to open the `enquiries` table in hPanel → Databases → phpMyAdmin. Search by the `ref` from the WhatsApp message. The `status` column is yours to update: `new`, `contacted`, `quoted`, `won`, `lost` or `spam`. Enquiries are deleted automatically after 365 days unless you choose another period.

## What the website never says

The website does not show fares, ratings, reviews, opening hours, an address or a service area, and it never promises a vehicle or a booking. Every enquiry is a request for a quote. If you want any of these shown, give Shailu the confirmed details first.

## If something looks wrong

- An enquiry arrived on WhatsApp but you can't find it in the database: send Shailu the reference.
- Emails stopped arriving: tell Shailu. Saving and WhatsApp keep working without email.
- A strange chat with a reference you don't recognise: it may be a test from Shailu on the staging site, which never uses your real customers' details.
