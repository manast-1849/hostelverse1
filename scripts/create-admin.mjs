import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const email=(process.env.ADMIN_EMAIL||'').trim().toLowerCase();const password=process.env.ADMIN_PASSWORD||'';const role=process.env.ADMIN_ROLE||'super_admin';
if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||password.length<12||!['mess_admin','canteen_admin','super_admin'].includes(role)){console.error('Set ADMIN_EMAIL, ADMIN_PASSWORD (12+ chars), and ADMIN_ROLE (mess_admin|canteen_admin|super_admin).');process.exit(1)}
const file=path.resolve('hostelverse-v2-data.json');const db=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{users:[],sessions:[]};
const user=db.users.find(u=>u.email===email);const salt=crypto.randomBytes(16).toString('hex');const passwordHash=`${salt}:${crypto.scryptSync(password,salt,64).toString('hex')}`;
if(user){user.role=role;user.passwordHash=passwordHash}else db.users.push({id:crypto.randomUUID(),name:'Campus Service Admin',email,passwordHash,college:'ABES College',hostel:'Campus services',role,skills:[],bio:'',joinedAt:new Date().toISOString()});
fs.writeFileSync(file,JSON.stringify(db,null,2),{mode:0o600});console.log(`Created/updated ${role} account: ${email}. Keep its password private.`);
