// Sample listings for demos and testing, at least two per category so every filter has something to show.
// Each is created once (matched by title) by `npm run seed:sidehustles`. Categories and subcategories come from src/shared/categories.js.
const ALL = ['STUDENT', 'FREELANCER', 'UNEMPLOYED', 'PART_TIME_WORKER', 'SENIOR_CITIZEN', 'PWD']
const L = (title, category, subcategory, openings, description, requiredSkills, experienceLevelRequired, estimatedWeeklyHours, workMode, location, payType, payAmountMin, payAmountMax, suitableFor = ALL, requiredDays = []) =>
    ({ title, category: [category], subcategory, openings, description, requiredSkills, experienceLevelRequired, estimatedWeeklyHours, workMode, location, payType, payAmountMin, payAmountMax, suitableFor, requiredDays })

export const LISTINGS = [
    // Writing & Content
    L('Freelance Social Media Content Writer', 'writing', 'copywriting', 3, 'Write captions and short posts for small local businesses. Flexible, remote, beginner-friendly.', ['writing', 'social media', 'content creation'], 'BEGINNER', 6, 'REMOTE', 'Remote', 'PER_TASK', 500, 2000, ['STUDENT', 'FREELANCER', 'PWD', 'PART_TIME_WORKER']),
    L('Blog Writer for a Local Travel Site', 'writing', 'articles', 2, 'Write 500-word articles about places to visit, eat and stay around the Visayas. Topics and photos are provided.', ['writing', 'english', 'content creation'], 'BEGINNER', 5, 'REMOTE', 'Remote', 'PER_TASK', 300, 800),
    L('Interview Transcriber', 'writing', 'transcription', 4, 'Type out recorded interviews and meetings into clean documents. Audio is clear and in English or Filipino.', ['typing', 'english', 'attention to detail'], 'NONE', 8, 'REMOTE', 'Remote', 'PER_TASK', 100, 400),
    // Marketing & Social Media
    L('Facebook Page Manager for Small Businesses', 'marketing', 'social media management', 2, 'Schedule posts, reply to messages and keep two or three small business pages active every week.', ['social media', 'content creation', 'communication'], 'BEGINNER', 8, 'REMOTE', 'Remote', 'FIXED', 2000, 4000, ['STUDENT', 'FREELANCER', 'PWD', 'UNEMPLOYED', 'PART_TIME_WORKER']),
    L('Customer Survey Interviewer', 'marketing', 'market research', 6, 'Ask shoppers short survey questions near malls and markets and record their answers on a tablet. Training provided.', ['communication', 'data entry'], 'NONE', 6, 'ONSITE', 'Quezon City', 'PER_TASK', 30, 60, ['STUDENT', 'UNEMPLOYED', 'PART_TIME_WORKER'], ['SAT', 'SUN']),
    // Education & Tutoring
    L('Online English Tutor (Part-Time)', 'education', 'language tutoring', 2, 'Tutor students online in conversational English. Set your own schedule.', ['tutoring', 'english', 'communication'], 'INTERMEDIATE', 10, 'REMOTE', 'Remote', 'HOURLY', 150, 350, ['STUDENT', 'FREELANCER', 'SENIOR_CITIZEN'], ['MON', 'WED', 'FRI']),
    L('Elementary Math and Reading Tutor', 'education', 'academic tutoring', 3, 'Help grade 1 to 6 pupils with homework and reading practice at their home or a nearby learning center.', ['tutoring', 'communication'], 'BEGINNER', 6, 'ONSITE', 'Davao City', 'HOURLY', 120, 200, ['STUDENT', 'FREELANCER', 'SENIOR_CITIZEN', 'UNEMPLOYED'], ['SAT']),
    L('After-School Activity Helper', 'education', 'child activities', 4, 'Supervise games, drawing and snack time for a small after-school group. Patience and a friendly attitude matter most.', ['communication'], 'NONE', 10, 'ONSITE', 'Iloilo City', 'HOURLY', 70, 100, ['STUDENT', 'UNEMPLOYED', 'PART_TIME_WORKER', 'SENIOR_CITIZEN'], ['MON', 'WED', 'FRI']),
    // Delivery & Logistics
    L('Local Food Delivery Rider', 'delivery', 'food delivery', 5, 'Deliver food orders within the city using your own motorcycle or bicycle.', ['driving', 'navigation', 'customer service'], 'NONE', 15, 'ONSITE', 'Cebu City', 'PER_TASK', 50, 150, ['UNEMPLOYED', 'PART_TIME_WORKER', 'STUDENT'], ['SAT', 'SUN']),
    L('Grocery and Errand Runner', 'delivery', 'errands', 3, 'Buy groceries and pay bills for busy families and seniors, then deliver them to their door.', ['navigation', 'communication'], 'NONE', 8, 'ONSITE', 'Baguio City', 'PER_TASK', 80, 200, ['STUDENT', 'UNEMPLOYED', 'PART_TIME_WORKER']),
    L('Weekend Parcel Packer', 'delivery', 'packing', 6, 'Pack and label online orders for a small shop before pickup by the courier.', ['attention to detail'], 'NONE', 12, 'ONSITE', 'Cebu City', 'HOURLY', 75, 95, ['STUDENT', 'UNEMPLOYED', 'PART_TIME_WORKER', 'PWD'], ['SAT', 'SUN']),
    // Finance & Bookkeeping
    L('Basic Bookkeeping Assistant (Remote)', 'finance', 'bookkeeping', 1, 'Help small businesses organize receipts and update spreadsheets weekly.', ['excel', 'bookkeeping', 'attention to detail'], 'BEGINNER', 5, 'REMOTE', 'Remote', 'FIXED', 1500, 3000, ['PWD', 'SENIOR_CITIZEN', 'UNEMPLOYED', 'FREELANCER']),
    L('Receipt and Expense Encoder', 'finance', 'expense records', 3, 'Encode photographed receipts into a shared spreadsheet and flag anything unclear.', ['excel', 'typing', 'attention to detail'], 'NONE', 6, 'REMOTE', 'Remote', 'PER_TASK', 100, 300),
    // Admin & Office Support
    L('Data Entry Clerk (Remote, Flexible)', 'admin support', 'data entry', 4, 'Encode survey responses and customer data into spreadsheets. No experience required.', ['typing', 'data entry', 'attention to detail'], 'NONE', 10, 'REMOTE', 'Remote', 'HOURLY', 80, 120, [...ALL, 'OTHER']),
    L('Virtual Assistant for an Online Store', 'admin support', 'virtual assistant', 1, 'Answer customer messages, update the product sheet and book courier pickups.', ['communication', 'excel', 'customer service'], 'BEGINNER', 12, 'REMOTE', 'Remote', 'HOURLY', 100, 180),
    L('Chat Support Agent (Part-Time)', 'admin support', 'customer support', 3, 'Reply to customer questions by chat and email using ready-made answers. Evening shifts available.', ['customer service', 'english', 'communication'], 'BEGINNER', 15, 'REMOTE', 'Remote', 'HOURLY', 110, 160, ['STUDENT', 'FREELANCER', 'PWD', 'UNEMPLOYED', 'PART_TIME_WORKER']),
    // Design & Creative
    L('Graphic Design for Small Shops', 'design', 'graphic design', 2, 'Design simple posters, menus, and logos for local shops.', ['graphic design', 'canva', 'photoshop'], 'INTERMEDIATE', 8, 'HYBRID', 'Cebu City', 'PER_TASK', 300, 1500, ['STUDENT', 'FREELANCER', 'PWD']),
    L('Product Photographer for Local Sellers', 'design', 'photography', 2, 'Take clean, well-lit photos of handmade and food products at the seller\'s shop. Bring your own phone or camera.', ['photography', 'communication'], 'INTERMEDIATE', 6, 'ONSITE', 'Makati', 'PER_TASK', 500, 1500, ['STUDENT', 'FREELANCER', 'PWD']),
    L('Short-Video Editor for Reels and TikTok', 'design', 'video editing', 2, 'Cut and caption 30 to 60 second videos from raw clips. Music and brand colors are provided.', ['video editing', 'content creation'], 'INTERMEDIATE', 8, 'REMOTE', 'Remote', 'PER_TASK', 300, 900, ['STUDENT', 'FREELANCER', 'PWD']),
    // Food & Beverage
    L('Home Baker Assistant', 'food', 'baking', 2, 'Help prepare, bake and box cakes and pastries for weekend orders. Hairnet and apron provided.', ['baking', 'cooking'], 'BEGINNER', 10, 'ONSITE', 'Cagayan de Oro', 'HOURLY', 70, 100, ['STUDENT', 'UNEMPLOYED', 'PART_TIME_WORKER', 'SENIOR_CITIZEN'], ['SAT', 'SUN']),
    L('Weekend Food Stall Helper', 'food', 'kitchen helper', 3, 'Prepare orders, serve customers and clean up at a busy weekend street-food stall.', ['cooking', 'customer service'], 'NONE', 12, 'ONSITE', 'Bacolod City', 'FIXED', 600, 900, ['STUDENT', 'UNEMPLOYED', 'PART_TIME_WORKER'], ['SAT', 'SUN']),
    // Crafts & Handmade
    L('Alterations and Sewing Helper', 'crafts', 'sewing', 2, 'Hem, patch and adjust garments for a neighborhood tailoring shop. Own sewing experience required.', ['sewing', 'attention to detail'], 'INTERMEDIATE', 15, 'ONSITE', 'Iloilo City', 'PER_TASK', 50, 300, ['UNEMPLOYED', 'PART_TIME_WORKER', 'SENIOR_CITIZEN', 'PWD']),
    L('Handmade Soap and Candle Packer', 'crafts', 'handmade products', 4, 'Wrap, label and box handmade soaps and candles for online orders and local fairs.', ['attention to detail'], 'NONE', 10, 'ONSITE', 'Baguio City', 'PER_TASK', 60, 120, ['STUDENT', 'UNEMPLOYED', 'PART_TIME_WORKER', 'SENIOR_CITIZEN', 'PWD']),
    // Technology
    L('Website and App Tester', 'technology', 'testing', 5, 'Try out new websites and apps on your phone or laptop and report bugs with short notes and screenshots.', ['attention to detail', 'communication'], 'NONE', 6, 'REMOTE', 'Remote', 'PER_TASK', 150, 500, [...ALL, 'OTHER']),
    L('Spreadsheet Automation for Small Offices', 'technology', 'spreadsheets', 1, 'Build simple spreadsheet formulas and templates that save a small office hours of manual work each week.', ['excel', 'attention to detail'], 'INTERMEDIATE', 5, 'REMOTE', 'Remote', 'FIXED', 1500, 4000, ['STUDENT', 'FREELANCER', 'PWD', 'UNEMPLOYED']),
    L('Data Labeling Contributor', 'technology', 'data labeling', 8, 'Tag images and short texts following a clear guide. Work in short sessions whenever you are free.', ['typing', 'attention to detail'], 'NONE', 10, 'REMOTE', 'Remote', 'PER_TASK', 50, 150, [...ALL, 'OTHER']),
    // Events
    L('Event Usher and Registration Staff', 'events', 'registration', 6, 'Greet guests, check names against the list and hand out programs at weekend seminars and school events.', ['communication', 'customer service'], 'NONE', 8, 'ONSITE', 'Quezon City', 'FIXED', 600, 1000, ['STUDENT', 'UNEMPLOYED', 'PART_TIME_WORKER'], ['SAT']),
    L('Event Setup and Teardown Crew', 'events', 'setup crew', 6, 'Set up chairs, tables and stage decorations before an event, then pack everything away afterwards.', ['attention to detail'], 'NONE', 8, 'ONSITE', 'Davao City', 'PER_TASK', 500, 800, ['STUDENT', 'UNEMPLOYED', 'PART_TIME_WORKER'], ['SAT', 'SUN']),
    // Retail & Sales
    L('Weekend Store Assistant', 'retail', 'store assistant', 3, 'Welcome customers, arrange shelves and run the cashier at a neighborhood shop.', ['customer service', 'sales'], 'NONE', 12, 'ONSITE', 'Cebu City', 'HOURLY', 80, 100, ['STUDENT', 'UNEMPLOYED', 'PART_TIME_WORKER'], ['SAT', 'SUN']),
    L('Online Seller Order Handler', 'retail', 'online selling', 2, 'Confirm orders from social media chats, prepare the order list and update buyers on delivery.', ['communication', 'data entry'], 'BEGINNER', 10, 'REMOTE', 'Remote', 'HOURLY', 90, 130, ['STUDENT', 'FREELANCER', 'PWD', 'UNEMPLOYED', 'PART_TIME_WORKER']),
    // Home & Community Services
    L('Part-Time House Cleaner', 'home services', 'cleaning', 3, 'Clean and tidy apartments and homes on a regular schedule. Cleaning supplies are provided.', ['attention to detail'], 'NONE', 10, 'ONSITE', 'Makati', 'HOURLY', 90, 120, ['UNEMPLOYED', 'PART_TIME_WORKER', 'SENIOR_CITIZEN', 'STUDENT']),
    L('Pet Sitter and Dog Walker', 'home services', 'pet care', 3, 'Walk dogs and feed pets while their owners are at work or away for the weekend.', ['communication'], 'NONE', 6, 'ONSITE', 'Quezon City', 'PER_TASK', 150, 400, ['STUDENT', 'UNEMPLOYED', 'PART_TIME_WORKER', 'SENIOR_CITIZEN']),
    L('Garden and Yard Helper', 'home services', 'gardening', 2, 'Water plants, trim hedges and keep the yard tidy for a few homes in the neighborhood.', ['gardening'], 'NONE', 8, 'ONSITE', 'Baguio City', 'HOURLY', 80, 110, ['UNEMPLOYED', 'PART_TIME_WORKER', 'SENIOR_CITIZEN', 'PWD']),
    L('Friendly Companion for Seniors', 'home services', 'senior companion', 2, 'Spend a few hours chatting, reading and walking with an elderly neighbor. Non-medical; no nursing needed.', ['communication'], 'NONE', 6, 'ONSITE', 'Iloilo City', 'HOURLY', 90, 130, ['STUDENT', 'UNEMPLOYED', 'PART_TIME_WORKER'])
]

// Physical demands of the sample jobs (see src/shared/accessibility.js). Only genuine requirements are listed.
const DEMANDS = {
    'Local Food Delivery Rider': ['DRIVING', 'FIELD_TRAVEL'],
    'Grocery and Errand Runner': ['WALKING_STANDING', 'FIELD_TRAVEL', 'LIFTING'],
    'Weekend Parcel Packer': ['WALKING_STANDING', 'HAND_DEXTERITY'],
    'Event Setup and Teardown Crew': ['LIFTING', 'WALKING_STANDING'],
    'Event Usher and Registration Staff': ['WALKING_STANDING', 'SPEAKING'],
    'Weekend Store Assistant': ['WALKING_STANDING', 'SPEAKING'],
    'Weekend Food Stall Helper': ['WALKING_STANDING', 'LIFTING'],
    'Part-Time House Cleaner': ['WALKING_STANDING', 'LIFTING'],
    'Pet Sitter and Dog Walker': ['WALKING_STANDING'],
    'Garden and Yard Helper': ['LIFTING', 'WALKING_STANDING'],
    'Customer Survey Interviewer': ['SPEAKING', 'WALKING_STANDING', 'FIELD_TRAVEL'],
    'Chat Support Agent (Part-Time)': ['CLEAR_VISION'],
    'Online English Tutor (Part-Time)': ['SPEAKING', 'HEARING_CALLS'],
    'Interview Transcriber': ['HEARING_CALLS'],
    'Product Photographer for Local Sellers': ['CLEAR_VISION', 'HEARING_CALLS'].slice(0, 1),
    'Alterations and Sewing Helper': ['HAND_DEXTERITY', 'CLEAR_VISION'],
    'Handmade Soap and Candle Packer': ['HAND_DEXTERITY']
}
for (const l of LISTINGS) if (DEMANDS[l.title]) l.workDemands = DEMANDS[l.title]
