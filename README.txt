FIND A COMPUTER NEAR YOU

PUT IT ONLINE FOR FREE (GitHub Pages)
1. Make a free account at github.com. Use a project email, not a school one.
2. Choose New repository. Name it computer-finder and set it to Public.
3. Choose "uploading an existing file". Unzip this folder on your computer, open it, and drag in everything inside. Choose Commit changes.
4. Go to Settings, then Pages. Under Branch, pick main, then Save.
5. After a few minutes the site is at https://YOURNAME.github.io/computer-finder/

LINK STRAIGHT TO A PLACE
Add # and a ZIP code to the address, such as https://YOURNAME.github.io/computer-finder/#19104

CHANGE THE LIST
1. Open data/sites.csv in Google Sheets or Excel.
2. Edit, add or delete rows. Keep the first row as it is.
   type: Library, Job center or Community organization
   confirmed: yes or no
   before_you_go: shows in red. Leave it blank if there are no requirements.
   lat and lon: the map pin. If you don't know them, leave both blank and the pin goes to the middle of the ZIP code.
3. Save as CSV with the same name, sites.csv.
4. On GitHub, open the data folder, choose Add file, then Upload files, and drop it in.
5. Update the "List last updated" date near the end of index.html.

EBT phone lines and login pages are in data/states.csv.

THE STREET MAP
The site uses OpenStreetMap, which is free and run on donations. It limits heavy use. If the map ever says access is blocked, open app.js, find the line near the top that starts with var MAP, and change 'openstreetmap' to 'usgs'. That switches to a free U.S. government map.
OpenStreetMap needs a real website address. If you open index.html from your computer, the page won't load its list, so use the preview file for that.

CREDITS
Street map: OpenStreetMap contributors. Backup map: USGS The National Map (public domain).
Map tool: Leaflet (BSD 2-Clause). Spreadsheet reader: Papa Parse (MIT). Font: Archivo (Open Font License).
ZIP code locations: GeoNames, CC BY 4.0.
Libraries: Public Libraries Survey FY2023, IMLS. Job centers: CareerOneStop. Community organizations: New York City Open Data, the cities of Philadelphia and Cleveland, United Way for Southeastern Michigan, Connected Dallas and each group's own site.
