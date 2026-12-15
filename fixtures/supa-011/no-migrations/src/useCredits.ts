export const spend = () => supabase.rpc("use_credits", { amount: 1 });
