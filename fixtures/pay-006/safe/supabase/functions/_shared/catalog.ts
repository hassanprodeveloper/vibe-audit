const PACKAGES = [{ id: "starter", name: "Starter", usd_price: 5, credits: 100 }];

export function getPackageById(id: string) {
  const found = PACKAGES.find((p) => p.id === id);
  if (!found) throw new Error("unknown package");
  return found;
}
