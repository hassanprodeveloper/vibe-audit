export function Field({ inputType }: { inputType: string }) {
  const hidden = inputType === "password";
  const token = localStorage.getItem("sb-fakeprojectref-auth-token");
  return <span>{hidden ? "*" : token}</span>;
}
