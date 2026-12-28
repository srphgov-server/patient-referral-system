# ប្រព័ន្ធគ្រប់គ្រងការបញ្ជូនជំងឺ (Patient Referral Management System)

ប្រព័ន្ធគេហទំព័រសម្រាប់គ្រប់គ្រងការបញ្ជូនអ្នកជំងឺចូល និងបញ្ជូនចេញ ដោយប្រើប្រាស់ **Bootstrap 5**, ផ្លាស់ប្តូរភាសា **ខ្មែរ / អង់គ្លេស** និងរក្សាទុកទិន្នន័យក្នុង **Google Sheet**។

## រចនាសម្ព័ន្ធឯកសារ (Project Structure)

- `index.html` — ទំព័រដើម Bootstrap 5 (Dashboard, Table, Modals)
- `css/style.css` — រចនាបថបន្ថែម (Custom styles & Khmer typography)
- `js/i18n.js` — វចនានុក្រមភាសាខ្មែរ និងអង់គ្លេស
- `js/data.js` — បញ្ជីផ្នែក, ស្រុកប្រតិបត្តិ (OD) ទាំង ៤, មូលដ្ឋានសុខាភិបាលតាម OD (Cascading/Independent List) និងរោគវិនិច្ឆ័យ
- `js/app.js` — កូដដំណើរការប្រព័ន្ធ (CRUD, Filters, CSV Export, Google Sheet API)
- `google-apps-script/Code.gs` — កូដ Backend សម្រាប់ដាក់ក្នុង Google Apps Script

## របៀបភ្ជាប់ជាមួយ Google Sheet

1. បង្កើត **Google Sheet** ថ្មីមួយនៅលើ Google Drive របស់អ្នក។
2. ចូលទៅកាន់ **Extensions** → **Apps Script**។
3. លុបកូដចាស់ចោល រួចចម្លងកូដពីឯកសារ `google-apps-script/Code.gs` មកដាក់ជំនួស ហើយចុច **Save**។
4. ចុច **Deploy** → **New deployment**។
5. ជ្រើសរើសប្រភេទ **Web app**:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
6. ចុច **Deploy** និងផ្តល់សិទ្ធិ (Authorize access) រួចចម្លង **Web App URL**។
7. បើក `index.html` ក្នុង Browser ចុចប៊ូតុង **ការកំណត់ Google Sheet** នៅខាងស្តាំខាងលើ បិទភ្ជាប់ Web App URL → ចុច **សាកល្បងការភ្ជាប់** → **រក្សាទុកការកំណត់**។

> **ចំណាំ**: មុនពេលភ្ជាប់ Google Sheet អ្នកអាចប្រើប្រាស់ប្រព័ន្ធភ្លាមៗក្នុង **របៀបសាកល្បង (LocalStorage)** បាន។ អ្នកអាចកែប្រែបញ្ជីមណ្ឌលសុខភាពតាមស្រុកប្រតិបត្តិនីមួយៗបានយ៉ាងងាយស្រួលនៅក្នុងឯកសារ `js/data.js`។
