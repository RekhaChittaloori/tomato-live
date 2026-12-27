# Tomato Live – Architecture

## 1. System Overview

Tomato Live is a real-time food delivery backend built using Node.js, Express.js, MongoDB, Redis, and BullMQ.

The system supports customer ordering, restaurant order management, payment event processing, asynchronous rider dispatch, and live delivery tracking.

## 2. Architecture Diagram

```mermaid
flowchart TD
    C[Customer] --> API[Express REST API]
    R[Restaurant] --> API
    D[Rider] --> API

    API --> AUTH[JWT Authentication & Authorization]
    API --> VAL[Zod Validation]
    AUTH --> CTRL[Controllers]
    VAL --> CTRL

    CTRL --> SVC[Business Services]
    SVC --> DB[(MongoDB Atlas)]
    SVC --> REDIS[(Redis GEO & Online Status)]
    SVC --> Q[BullMQ Dispatch Queue]

    Q --> W[Dispatch Worker]
    W --> REDIS
    W --> DB
    W --> OFFER[Time-Limited Rider Offers]

    D --> OFFER
    OFFER --> API

    API --> PAY[Payment Webhook]
    PAY --> DB

    API --> SSE[SSE Tracking Endpoint]
    SSE --> C

    API --> AI[AI Support Service]
    AI --> TOOL[Authorized Order Data Tool]
    TOOL --> DB
    AI --> OLLAMA[Local Ollama Model]
```

## 3. System Flow

1. Customers authenticate using JWT.
2. Customers place orders through the order API.
3. Idempotency keys prevent duplicate order creation.
4. Payment webhooks verify HMAC signatures and process payment events.
5. Restaurants update order status.
6. When an order becomes `READY`, BullMQ queues rider dispatch.
7. Redis GEO identifies nearby online riders.
8. The dispatch worker creates a time-limited rider offer.
9. Rider acceptance uses a MongoDB transaction to reserve capacity and assign the order.
10. Rider location updates are stored in Redis with a 60-second expiry.
11. Server-Sent Events (SSE) stream order status and rider tracking updates.
12. AI support retrieves authorized order information through a backend tool before generating an answer.

## 4. Main Components

| Component | Responsibility |
|---|---|
| Routes | Define API endpoints |
| Controllers | Handle HTTP requests and responses |
| Services | Implement business logic |
| Models | Define MongoDB schemas |
| Middleware | Authentication, authorization, validation and error handling |
| Queues | Manage asynchronous background jobs |
| Workers | Process dispatch and offer-expiry jobs |
| Redis | Store geospatial rider locations and online status |
| SSE | Stream real-time tracking information |
| AI Support Service | Retrieve authorized order information and generate support responses |

## 5. Data Model

### User

Represents customers, restaurants, and riders.

Important fields:

- `_id`
- `name`
- `email`
- `password`
- `role`
- `isActive`
- `isAvailable`
- `activeOrderCount`
- `capacity`

### Order

Stores food ordering and delivery information.

Important fields:

- `_id`
- `customerId`
- `restaurantId`
- `riderId`
- `items`
- `deliveryLocation`
- `total`
- `status`
- `paymentStatus`
- `idempotencyKey`
- `requestHash`

### Offer

Represents a temporary delivery assignment offer.

Important fields:

- `_id`
- `orderId`
- `riderId`
- `distanceKm`
- `status`
- `expiresAt`

### PaymentEvent

Stores payment webhook event information for duplicate-event protection.

Important fields:

- `eventId`
- `orderId`
- `eventType`
- `processedAt`

## 6. Concurrency and Reliability

The backend uses database constraints and conditional updates to protect critical operations.

- **Idempotent order creation:** A unique customer/idempotency-key index helps prevent duplicate order creation.
- **Order state transitions:** Conditional updates help prevent invalid or conflicting status changes.
- **Rider capacity:** Conditional capacity reservation helps prevent assigning more orders than a rider can handle.
- **Offer acceptance:** MongoDB transactions coordinate rider reservation and order assignment.
- **Offer uniqueness:** Database constraints help prevent duplicate pending offers for the same order.
- **Payment idempotency:** Unique payment event IDs prevent processing the same webhook event multiple times.
- **Asynchronous dispatch:** BullMQ separates rider discovery and dispatch processing from the HTTP request lifecycle.

These mechanisms are designed to improve consistency under concurrent requests. Full concurrency and load testing remain pending.

## 7. Rider Dispatch Design

1. A restaurant marks an order as `READY`.
2. The backend adds a dispatch job to BullMQ.
3. A background worker retrieves nearby riders using Redis GEO.
4. The worker checks rider availability, online status, and capacity.
5. An eligible rider receives a time-limited offer.
6. The offer expires if it is not accepted within the configured window.
7. The worker can attempt dispatch again while excluding previously offered riders.

Redis stores frequently updated location information, while MongoDB maintains persistent rider and order records.

## 8. Real-Time Tracking

Rider location updates are stored in Redis using geospatial commands.

An online-status key uses a 60-second expiry to help identify inactive riders.

Server-Sent Events (SSE) provide a one-way communication channel for streaming order status and tracking updates to clients.

## 9. AI Support

The support endpoint uses a local Ollama model.

The backend retrieves authorized order information and supplies it to the model as tool output.

- The backend controls database access.
- Order access is restricted through authentication and authorization.
- The model does not independently access MongoDB.
- The generated response is based on the retrieved order context.

## 10. Design Decisions and Trade-offs

| Technology / Approach | Reason | Trade-off |
|---|---|---|
| MongoDB | Flexible storage for orders, users and payment events | Requires careful indexing and transaction design |
| Redis GEO | Fast nearby-rider discovery | Location data is temporary and needs freshness checks |
| BullMQ | Asynchronous dispatch and delayed jobs | Requires a running worker and Redis availability |
| JWT | Stateless API authentication | Token expiry and secure handling must be managed |
| SSE | Simple server-to-client live updates | Primarily one-way communication |
| Ollama | Local AI model integration | Response quality and speed depend on the local model |
| Idempotency keys | Protect against duplicate order requests | Requires request-hash and key management |

## 11. Limitations

- ETA is an approximate estimate, not a road-network prediction.
- Payment integration uses a signed mock webhook, not a real payment gateway.
- Continuous rider ping simulation and multi-order concurrency testing remain to be verified.
- SSE end-to-end behavior requires further verification.
- Automated test coverage is still being completed.
- The project is a backend engineering challenge implementation and is not yet a production-ready delivery platform.

## 12. Future Improvements

- Integrate a real payment gateway.
- Add road-network-based ETA calculations.
- Expand automated integration and concurrency tests.
- Add monitoring, structured logging and operational metrics.
- Improve dispatch retry and rider reassignment strategies.
- Add production-grade deployment and scaling configurations.
