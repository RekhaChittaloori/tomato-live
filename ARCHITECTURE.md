\# Tomato Live – Architecture



\## System Flow



1\. Customers authenticate using JWT.

2\. Customers place orders through the order API.

3\. Idempotency keys prevent duplicate order creation.

4\. Payment webhook verifies HMAC signatures and processes payment events.

5\. Restaurants update order status.

6\. When an order becomes READY, BullMQ queues rider dispatch.

7\. Redis GEO identifies nearby online riders.

8\. The system creates a time-limited rider offer.

9\. Rider acceptance uses a MongoDB transaction to reserve capacity and assign the order.

10\. Rider location updates are stored in Redis with a 60-second expiry.

11\. SSE streams order status and rider tracking updates.

12\. AI support retrieves authorized order information through a backend tool before generating an answer.



\## Main Components



\- \*\*Routes:\*\* API endpoint definitions.

\- \*\*Controllers:\*\* HTTP request and response handling.

\- \*\*Services:\*\* Business logic.

\- \*\*Models:\*\* MongoDB schemas.

\- \*\*Queues and Workers:\*\* Asynchronous dispatch and offer expiry.

\- \*\*Middleware:\*\* Authentication, authorization, validation and error handling.

\- \*\*Redis:\*\* Geospatial rider locations and online status.



\## Concurrency and Reliability



\- Unique customer/idempotency-key index.

\- Conditional order state transitions.

\- Conditional rider capacity reservation.

\- MongoDB transactions for offer acceptance.

\- Unique pending-offer constraint per order.

\- Payment event ID uniqueness for webhook idempotency.



\## AI Support



The support endpoint uses a local Ollama model. The backend retrieves authorized order data and supplies it to the model as tool output. The model does not independently access the database.



\## Limitations



\- ETA is an approximate estimate, not a road-network prediction.

\- Continuous rider ping simulation and multi-order concurrency testing remain to be verified.

\- Payment integration is a signed mock webhook, not a real payment gateway.

