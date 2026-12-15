export async function spend(amount: number) {
  await supabase.rpc("use_credits", { p_amount: amount });
  await supabase.rpc("add_credits", { p_user_id: "x", p_amount: 1 });
  await supabase.rpc(dynamicName);
}
