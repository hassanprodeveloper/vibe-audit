"use client";

// Next.js replaces non-public env vars with an empty string in client code: importing one is not a value leak.
export const secretName = process.env.STRIPE_SECRET_KEY;
export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
