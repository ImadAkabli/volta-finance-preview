Volta Finance website, front end
================================

Open index.html to start. Every page is a plain HTML file, so the site works on any static host (Netlify, Vercel, S3, Azure Static Web Apps, IIS, Apache).

What is inside
- 31 pages: home, about, investment managers, team and profiles, board and profiles, governance, all reporting and fund structure pages, share price, dividends, news, insights, contact, legal notice, privacy and cookie policies, 404.
- document.html is the reader. Every report, announcement, KID and portfolio file opens there, inside the site. Nothing is downloaded.
- docs/ holds the 840+ original PDFs and 4 conference call recordings.
- assets/data/catalog.js lists every document (title, date, section, file). Add a line here to publish a new document.
- assets/data/xlsx/ holds the 127 portfolio spreadsheets, converted to searchable, sortable tables.
- assets/vendor/pdfjs/ is Mozilla PDF.js, which renders the PDFs on the page with page navigation, zoom and search.

Opening from your computer
Double-clicking index.html works. When opened from disk, browsers block PDF.js, so the reader falls back to the browser's own PDF view inside the page. On a web server you get the full reader with search and zoom on desktop and phone.
To preview the full reader locally, run this in the folder:  python3 -m http.server 8000  then open http://localhost:8000

Things to wire up before launch
- Newsletter form: front end only, connect it to your email provider.
- Share price: live chart from TradingView (EURONEXT:VTA, LSE:VTA, LSE:VTAS).
- Key figures in the top strip and home page come from the October 2026 monthly report. Update them each month in the page sources.
