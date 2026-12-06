const fs = require('fs');

const METHOD = ['cash', 'momo', 'bank'];

// 73 distinct Ghanaian donor names (no apostrophes to keep SQL escaping simple)
const donors = [
  "Kwesi Mensah","Ama Okyere","Kwabena Boateng","Esi Labi","Kofi Asamoah",
  "Nana Aba Ansah","Kwame Bonsu","Abena Owusu","Yaw Mensah","Efua Wireko",
  "Kwadwo Nyarko","Maame Serwaa","Opoku Mensah","Florence Kumi","Kofi Amoako",
  "Grace Adjei","Kwesi Boamah","Nana Yaa Mensah","Daniel Ankomah","Rita Amartey",
  "Kwabena Agyei","Ruth Mensah","Kofi Owusu","Felicia Boateng","Kwame Nkrumah",
  "Ama Boahen","Kwadwo Baah","Esi Amoah","Kwesi Twumasi","Maame Abena",
  "Opoku Prempeh","Naa Bugre","Kwame Osei","Adelaide Mensah","Kofi Nyarko",
  "Gifty Annan","Kwabena Owusu","Ama Kwarteng","Kwesi Kwaa","Nana Esi",
  "Kofi Bimpong","Felicia Asiedu","Kwadwo Mensah","Esi Boateng","Kwame Acheampong",
  "Maame Serwa","Opoku Nkrumah","Ama Mensah","Kwesi Boadu","Naa Ashie",
  "Kofi Oteng","Grace Nkrumah","Kwabena Akowuah","Esi Afrifa","Kwame Boateng",
  "Ama Wireko","Kwadwo Asante","Rita Mensah","Kofi Asante","Nana Boahen",
  "Kwesi Ansah","Maame Abena","Opoku Mensah","Felicia Kumi","Kwame Nyarko",
  "Ama Acheampong","Kwabena Owusu","Esi Boamah","Kwesi Nkrumah","Naa Boateng",
  "Kofi Frimpong","Abena Owusu","Kwadwo Boateng"
];

const categories = ['individual','individual','individual','family','individual','church','company','group','individual','individual'];
const recipients = ['family','family','spouse','child','family','parent','sibling','family','grandchild','family'];

const amounts = [20,50,30,100,25,500,75,40,200,15,30,150,10,60,120,25,100,35,80,200,45,30,150,50,250,60,20,100,15,40,180,30,75,120,25,50,200,10,90,60,300,45,100,20,150,35,80,120,50,25,200,15,40,100,60,180,30,75,20,150,45,120,50,200,30,90,100];

function pick(arr, i){ return arr[i % arr.length]; }

let momoProviders = ["MTN MoMo","Tigo Cash","AirtelTigo Money"];
let bankProviders = ["GCB","ADB","Ecobank","Fidelity Bank"];

function esc(s){ return s == null ? 'NULL' : "'" + String(s).replace(/'/g,"''") + "'"; }

const rows = [];
for (let i = 0; i < donors.length; i++) {
  const method = METHOD[i % 3]; // 0 cash, 1 momo, 2 bank -> 25/24/24
  const name = donors[i];
  const phone = "0" + (2000000000 + i * 137 + (i%3)*1000000);
  const category = pick(categories, i);
  const affiliation = (category !== 'individual') ? esc(pick(["St. George's Church","Asante Family Group","Adumoa Trading","Friends of the Family","KNUST 92 Cluster"], i)) : 'NULL';
  const recType = pick(recipients, i);
  const recName = recType === 'spouse' ? esc("Madam Abena Asante") : recType === 'child' ? esc("Kwame Asante Jr.") : recType === 'parent' ? esc("Nana Mensah Asante") : 'NULL';
  const amount = amounts[i] != null ? amounts[i] : (20 + ((i * 37) % 12) * 25);
  let provider = 'NULL', acct = 'NULL', txn = 'NULL';
  if (method === 'momo') {
    provider = esc(momoProviders[i % momoProviders.length]);
    acct = esc(phone);
    txn = esc("MOMO-" + (100000000 + i*731 + (i%97)));
  } else if (method === 'bank') {
    provider = esc(bankProviders[i % bankProviders.length]);
    acct = esc("1" + (100000000 + i*977 + (i%9)));
    txn = esc("TXN-" + (200000000 + i*149 + (i%131)));
  }
  // rep_name + recorded_by (owner profile c4444256-2152-4dfe-8bce-a4176c29bd8b)
  rows.push(
    "('30a29ac1-89de-4b1b-a9fd-053a3cc624ef'," + (i+1) + ", " + esc(name) + ", " + esc(phone) +
    ", " + esc(category) + ", " + affiliation + ", " + esc(recType) + ", " + recName +
    ", " + amount + ", " + esc(method) + ", " + provider + ", " + acct + ", " + txn +
    ", NULL, 'c4444256-2152-4dfe-8bce-a4176c29bd8b', 'Ama Asante')"
  );
}

const sql =
  "INSERT INTO public.donations " +
  "(memorial_id, receipt_no, donor_name, donor_phone, donor_category, affiliation, recipient_type, recipient_name, amount, method, provider, account_number, transaction_id, note, recorded_by, rep_name) " +
  "VALUES\n" + rows.join(",\n") + ";\n" +
  "UPDATE public.memorials SET receipt_seq = 73, updated_at = now() WHERE id = '30a29ac1-89de-4b1b-a9fd-053a3cc624ef';";

fs.writeFileSync('tmp-photos/donations.sql', sql);
console.log("rows:", rows.length);
console.log("cash:", rows.filter((_,i)=>METHOD[i%3]==='cash').length,
            "momo:", rows.filter((_,i)=>METHOD[i%3]==='momo').length,
            "bank:", rows.filter((_,i)=>METHOD[i%3]==='bank').length);
console.log("SQL bytes:", sql.length);
