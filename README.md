\# Tomato Live – Real-Time Food Delivery Backend



A backend system for food ordering, payment processing, rider dispatch and real-time delivery tracking.



\## Tech Stack

\- Node.js and Express.js

\- MongoDB and Mongoose

\- Redis GEO

\- BullMQ

\- JWT Authentication

\- Server-Sent Events (SSE)

\- Zod validation

\- Ollama (local AI support)

\- Swagger / OpenAPI



\## Core Features

\- JWT authentication and role-based authorization.

\- Order lifecycle management and idempotent order creation.

\- Rider location updates and online/offline tracking.

\- Nearby rider discovery and asynchronous dispatch.

\- Time-limited rider offers and transactional assignment.

\- Signed payment webhook with HMAC verification and duplicate-event protection.

\- Real-time order tracking through SSE.

\- AI customer support grounded in authenticated order data.



\## Local Setup



1\. Clone the repository.

2\. Install dependencies: `npm install`.

3\. Configure environment variables using `.env.example`.

4\. Start MongoDB and Redis.

5\. Start Ollama and pull the configured model if using local AI support.

6\. Start the application: `npm run dev`.



\## API Documentation

Swagger documentation: `/docs`



\## Testing

Run `npm test`.



Automated test coverage is still being completed. Manual API verification has been performed for the main authentication, order, dispatch, payment and AI workflows.



\## Architecture

See \[ARCHITECTURE.md](ARCHITECTURE.md).



\## Note

This project is a backend engineering challenge implementation. ETA calculations and payment processing use demo logic, not production payment or mapping providers.

