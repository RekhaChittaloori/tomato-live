git status --short# Tomato Live – Real-Time Food Delivery Backend

A backend system for food ordering, payment processing, rider dispatch, and real-time delivery tracking.

## Tech Stack

- Node.js and Express.js
- MongoDB and Mongoose
- Redis GEO
- BullMQ
- JWT Authentication
- Server-Sent Events (SSE)
- Zod validation
- Ollama (local AI support)
- Swagger / OpenAPI

## Core Features

- JWT authentication and role-based authorization.
- Order lifecycle management and idempotent order creation.
- Rider location updates and online/offline tracking.
- Nearby rider discovery and asynchronous dispatch.
- Time-limited rider offers and transactional assignment.
- Signed payment webhook with HMAC verification and duplicate-event protection.
- Real-time order tracking through SSE.
- AI customer support grounded in authenticated order data.

## Local Setup

1. Clone the repository.
2. Install dependencies: `npm install`.
3. Configure environment variables using `.env.example`.
4. Start MongoDB and Redis.
5. Start Ollama and pull the configured model if using local AI support.
6. Start the application: `npm run dev`.

## API Documentation

Swagger documentation: `/docs`

## Demo Test Accounts

The following accounts are intended only for challenge demonstration and testing.

| Role | Email | Password |
|---|---|---|
| Customer | `test.rider@example.com` | `TestPass123` |
| Restaurant | `restaurant.test@example.com` | `RestaurantTest123` |
| Rider | `rider.test@example.com` | `RiderTest123` |

Do not use these credentials for real accounts or production deployments.

## Feature Implementation and Verification Status

| Feature | Status |
|---|---|
| JWT authentication and role-based authorization | Implemented |
| Customer, restaurant and rider login | Tested |
| Order creation | Tested |
| Idempotent order creation | Tested |
| Payment webhook HMAC verification | Tested |
| Duplicate payment-event protection | Tested |
| Restaurant order status management | Tested |
| Redis-based rider location storage | Tested |
| Geospatial rider discovery | Tested |
| Asynchronous dispatch using BullMQ | Tested |
| Time-limited rider offer generation | Tested |
| Rider offer acceptance | Pending end-to-end verification |
| Pickup and delivery workflow | Pending end-to-end verification |
| SSE live tracking | Implemented; end-to-end verification pending |
| Continuous rider location updates | Pending verification |
| Concurrent assignment and load testing | Pending verification |
| AI customer support | Manual verification performed; broader testing pending |

## Testing

Run automated tests:

```bash
npm test
```

Automated test coverage is still being completed.

Manual API verification has been performed for the main authentication, order creation, idempotency, restaurant status transitions, payment webhook verification, rider location updates, geospatial discovery, and asynchronous dispatch workflows.

Some end-to-end workflows and concurrency scenarios remain pending verification.

## AI Usage Log

ChatGPT was used as a development assistant during the project for:

- Understanding and debugging Node.js, Express.js, Redis, and BullMQ workflows.
- Reviewing API implementation approaches and troubleshooting errors.
- Planning API testing scenarios.
- Improving project documentation and architecture explanations.

Ollama is included as a local AI integration for customer support.

Implementation decisions, code changes, and testing were reviewed during development. Temporary scripts were used to test dispatch workflows.

## Architecture

See [ARCHITECTURE.md](ARCHITECTURE.md) for the system architecture, data model, and design trade-offs.

## Important Notes

- This project is a backend engineering challenge implementation.
- ETA calculations and payment processing use demo logic, not production mapping or payment providers.
- Redis is used for geospatial rider discovery and online-status tracking.
- BullMQ handles asynchronous dispatch jobs.
- MongoDB stores persistent application data.
- The application is intended for demonstration and learning, not as a production-ready food delivery platform.
