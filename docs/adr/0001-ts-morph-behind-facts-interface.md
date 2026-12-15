# Build a custom analysis engine on ts-morph, behind a facts interface

We analyze TypeScript with ts-morph and expose only plain "facts" (handlers, calls, ordering, one-hop imports) to Rules, so the parser can be swapped later. We rejected building on Semgrep because its rules license bars redistribution in competing tools, its Community Edition taint analysis is single-function, and it has no npm package. TypeScript 7 shipped without a JS compiler API, so the parser dependency is a known risk the interface contains.
