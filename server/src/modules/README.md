# Business modules

Business modules own their routes, controllers, services, repositories, and
validation schemas where applicable. Shared infrastructure such as
authentication, database access, response formatting, and notification event
creation remains in the corresponding shared modules.

Implemented modules include authentication, packages, categories, bookings,
profiles, customer analytics, customer and manager payment-history reads,
notifications, admin user management, contact/newsletter intake, and Gemini
catering recommendations.

SSLCommerz payment initiation and callback verification, manager/admin
analytics, and AI integrations remain outside the implemented API surface.
