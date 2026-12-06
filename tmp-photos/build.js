const fs = require('fs');
const p = fs.readFileSync('tmp-photos/p.b64','utf8').trim();
const s = fs.readFileSync('tmp-photos/s.b64','utf8').trim();
const sql = `UPDATE public.memorials
SET photo_path = 'data:image/jpeg;base64,${p}',
    secondary_photo_path = 'data:image/jpeg;base64,${s}',
    status = 'pending',
    review_note = NULL,
    reviewed_at = NULL,
    reviewed_by = NULL,
    updated_at = now()
WHERE id = '30a29ac1-89de-4b1b-a9fd-053a3cc624ef';`;
fs.writeFileSync('tmp-photos/update.sql', sql);
console.log('SQL length:', sql.length);
console.log('portrait b64:', p.length, 'secondary b64:', s.length);
