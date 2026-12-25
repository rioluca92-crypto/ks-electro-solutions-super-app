import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return Response.json({error:"Method not allowed"},{status:405,headers:cors});
 const url=Deno.env.get("SUPABASE_URL")!,anonKey=Deno.env.get("SUPABASE_ANON_KEY")!,serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 const token=(req.headers.get("Authorization")??"").replace(/^Bearer\s+/i,"");
 if(!token)return Response.json({error:"Sign in as an Admin first."},{status:401,headers:cors});
 const userClient=createClient(url,anonKey,{global:{headers:{Authorization:"Bearer "+token}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:authData,error:authError}=await userClient.auth.getUser(token);
 if(authError||!authData.user)return Response.json({error:"Invalid or expired session."},{status:401,headers:cors});
 const adminClient=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:profile}=await adminClient.from("profiles").select("role,is_active").eq("id",authData.user.id).maybeSingle();
 if(!profile||profile.role!=="admin"||!profile.is_active)return Response.json({error:"Only an active Admin can invite employees."},{status:403,headers:cors});
 let body:{employee_id?:string};try{body=await req.json()}catch{return Response.json({error:"Invalid request body."},{status:400,headers:cors})}
 if(!body.employee_id)return Response.json({error:"Employee record is required."},{status:400,headers:cors});
 const {data:employee,error:employeeError}=await adminClient.from("employees").select("id,email,full_name,employment_status,user_id").eq("id",body.employee_id).maybeSingle();
 if(employeeError||!employee)return Response.json({error:"Employee record not found."},{status:404,headers:cors});
 if(employee.employment_status!=="active")return Response.json({error:"Only active employees can be invited."},{status:409,headers:cors});
 if(employee.user_id)return Response.json({error:"This employee already has a linked login."},{status:409,headers:cors});
 const email=String(employee.email??"").trim().toLowerCase();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return Response.json({error:"Add a valid employee email in the HR record first."},{status:400,headers:cors});
 const {data:invited,error:inviteError}=await adminClient.auth.admin.inviteUserByEmail(email,{data:{full_name:employee.full_name},redirectTo:"https://rioluca92-crypto.github.io/ks-electro-solutions-super-app/"});
 if(inviteError)return Response.json({error:inviteError.message},{status:400,headers:cors});
 return Response.json({success:true,invited_email:email,user_id:invited.user?.id},{status:200,headers:cors});
});
