# BEAJS21

E-Commerce Application - NestJS (Auth, User, Brand, Category, Product, Cart: Redis, Email OTP, JWT, Gmail Signup, CORS, Middleware, Guards, Decorators, Global Module, Interceptors, Multer, AWS S3)

## Setup

1. Install: `npm install`
2. Start MongoDB and Redis
3. Copy `.env.example` to `.env.development` and set every value
4. Run: `npm run start:dev` (reads `.env.development`)
5. Production: set `NODE_ENV=production` and create `.env.production`

Gmail needs an App Password in `EMAIL_PASSWORD`. `EMAIL_HOST` and `EMAIL_PORT` are optional (use another SMTP server).

Image upload needs an S3 bucket: set `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` and `AWS_BUCKET_NAME`. The app starts without them, only the image routes fail. `AWS_ENDPOINT` is optional (a local S3 such as MinIO).

## Folder Structure

```
src/
  common/
    decorator/    auth, role, token, user, lang, gte (IsGTE), trim, MatchBetweenFields, AtLeastOneField
    enum/         user, security (+ LanguageEnum), email, multer, delete (ARCHIVE, ACTIVE)
    event/        email.event.ts
    guard/        authentication, authorization
    interceptor/  watch, language, response, multer
    interface/    user, auth, brand, category, product, cart, paginate
    middleware/   authentication.middleware.ts
    module/       auth/auth.module.ts (SharedAuthModule), security/
    pipe/         zod-validation.pipe.ts
    repository/   base.repository.ts, user, brand, category, product, cart
    service/      cache (Redis), email, token (JWT), cloud (S3)
    type/         multer.types.ts
    utils/        otp.ts, text.ts (slug), status.hooks.ts, email.template.ts, multer/local.multer.ts
  model/          user, brand, category, product, cart (schemas + hooks)
  modules/
    authentication/   controller, service, module, dto/
    user/             controller, service, module, dto/
    brand/            controller, service, module, dto/
    category/         controller, service, module, dto/
    product/          controller, service, module, dto/
    cart/             controller, service, module, dto/
    demo/             old lessons (middleware, pipes, in-memory products)
PLAN.md           Design notes (Category, Brand, Cart)
```

## Routes

| Method | Route                          | Notes                                                                                                                                                                |
| ------ | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/`                            | Hello World                                                                                                                                                          |
| POST   | `/auth/signup`                 | Hashes password, encrypts phone, emails a 6 digit code                                                                                                               |
| PATCH  | `/auth/confirm-email`          | `email`, `otp`                                                                                                                                                       |
| PATCH  | `/auth/resend-confirm-email`   | `email`                                                                                                                                                              |
| POST   | `/auth/login`                  | Returns `access_token` and `refresh_token`                                                                                                                           |
| POST   | `/auth/rotate-token`           | Refresh token in `Authorization`, old pair is revoked                                                                                                                |
| POST   | `/auth/logout`                 | `flag`: `ONLY` (this session) or `ALL` (every device)                                                                                                                |
| POST   | `/auth/forgot-password`        | Emails a code (same reply for unknown emails)                                                                                                                        |
| PATCH  | `/auth/reset-password`         | `email`, `otp`, `password`, `confirmPassword`                                                                                                                        |
| POST   | `/auth/signup-gmail`           | `idToken` from Google                                                                                                                                                |
| POST   | `/auth/login-gmail`            | `idToken` from Google                                                                                                                                                |
| GET    | `/user`                        | Profile (`@Auth`, `@User`), message follows `Accept-Language` (`en` or `ar`)                                                                                         |
| PATCH  | `/user`                        | `username`, `phone`, `gender`, `DOB`, `lang` (`en` or `ar`), at least one, missing fields stay as they are                                                           |
| PATCH  | `/user/password`               | `oldPassword`, `password`, `confirmPassword`                                                                                                                         |
| PATCH  | `/user/profile-image`          | form-data `attachment` (one image, max 5 MB)                                                                                                                         |
| PATCH  | `/user/profile-cover-image`    | form-data `cover` (1 to 5 images), replaces the old ones                                                                                                             |
| GET    | `/user/profile-image`          | Signed link (expires in `AWS_EXPIRES_IN` seconds)                                                                                                                    |
| GET    | `/user/profile-cover-image`    | Signed links of the cover images                                                                                                                                     |
| DELETE | `/user/profile-image`          | Deletes the profile image                                                                                                                                            |
| DELETE | `/user/freeze`                 | Soft delete own account                                                                                                                                              |
| PATCH  | `/user/:userId/restore`        | Admin only, restores a frozen account                                                                                                                                |
| DELETE | `/user/:userId`                | Admin only, deletes a frozen account and its bucket folder                                                                                                           |
| POST   | `/brand`                       | Admin. form-data `name`, `image` (required)                                                                                                                          |
| GET    | `/brand`                       | Public. Active brands. Query: `page`, `limit`, `search`                                                                                                              |
| GET    | `/brand/admin`                 | Admin. Also archived brands. Extra query: `status` (0 or 1)                                                                                                          |
| GET    | `/brand/admin/:brandId`        | Admin. One brand with `createdBy` and `updatedBy`                                                                                                                    |
| GET    | `/brand/:brandId`              | Public. One active brand                                                                                                                                             |
| PATCH  | `/brand/:brandId`              | Admin. form-data `name` and/or `image`                                                                                                                               |
| PATCH  | `/brand/:brandId/status`       | Admin. Body `{ "status": 0 }` freezes, `1` restores                                                                                                                  |
| DELETE | `/brand/:brandId`              | Admin. Deletes a frozen brand for good                                                                                                                               |
| POST   | `/category`                    | Admin. form-data `name`, `image` (required), `parentId?`, `brandIds?` (repeat the field)                                                                             |
| GET    | `/category`                    | Public. Query: `page`, `limit`, `search`, `parentId` (`null` = roots), `brandId`                                                                                     |
| GET    | `/category/admin`              | Admin. Also archived. Extra query: `status`                                                                                                                          |
| GET    | `/category/admin/:categoryId`  | Admin. One category with its children                                                                                                                                |
| GET    | `/category/:categoryId`        | Public. One active category with its children                                                                                                                        |
| PATCH  | `/category/:categoryId`        | Admin. `name`, `parentId` (`null` = root), `brandIds` (empty clears), `image`                                                                                        |
| PATCH  | `/category/:categoryId/status` | Admin. `{ "status": 0 }` or `1`                                                                                                                                      |
| DELETE | `/category/:categoryId`        | Admin. Deletes a frozen category for good                                                                                                                            |
| POST   | `/product`                     | Admin. form-data `name`, `description?`, `stock?`, `originalPrice`, `salePrice`, `discountPercent?`, `categoryId`, `brandId`, `image` (required), `gallery` (0 to 5) |
| GET    | `/product`                     | Public. Active products. Query: `page`, `limit` (max 100), `search`, `brandId`, `categoryId`                                                                         |
| GET    | `/product/admin`               | Admin. Also archived. Extra query: `status`                                                                                                                          |
| GET    | `/product/admin/:productId`    | Admin. One product with `createdBy` and `updatedBy`                                                                                                                  |
| GET    | `/product/:productId`          | Public. One active product                                                                                                                                           |
| PATCH  | `/product/:productId`          | Admin. Any field and/or new `image` and `gallery`                                                                                                                    |
| PATCH  | `/product/:productId/status`   | Admin. `{ "status": 0 }` or `1`                                                                                                                                      |
| DELETE | `/product/:productId`          | Admin. Deletes a frozen product for good                                                                                                                             |
| GET    | `/cart`                        | Logged in user. Live prices, total, `available` flag per line                                                                                                        |
| POST   | `/cart`                        | `{ "productId", "quantity" }` (quantity default 1), adds to the old quantity                                                                                         |
| PATCH  | `/cart/:productId`             | `{ "quantity" }`                                                                                                                                                     |
| DELETE | `/cart/:productId`             | Removes one product                                                                                                                                                  |
| DELETE | `/cart`                        | Clears the cart                                                                                                                                                      |
| GET    | `/demo/mw/public`              | Excluded from the middleware                                                                                                                                         |
| GET    | `/demo/mw/private`             | Needs `Authorization: Bearer <access_token>` (middleware)                                                                                                            |
| POST   | `/products`                    | Demo (in memory), body validated with Zod                                                                                                                            |
| GET    | `/products`                    | Query: `search`, `inStock`, `page`, `limit`                                                                                                                          |
| GET    | `/products/:id`                | `ParseIntPipe` on `id`                                                                                                                                               |
| PATCH  | `/products/:id`                | At least one field, Zod validated                                                                                                                                    |
| DELETE | `/products/:id`                | Deletes one product                                                                                                                                                  |
| POST   | `/demo/echo/:id`               | `@Param`, `@Query`, `@Body`, `@Headers`                                                                                                                              |
| GET    | `/demo/express`                | `@Req` and `@Res` (Express)                                                                                                                                          |
| GET    | `/demo/slow`                   | 2s delay (RxJS `delay`)                                                                                                                                              |
| POST   | `/demo/pipe/param`             | `ValidationPipe` on the param, `@ValidateIf`                                                                                                                         |
| GET    | `/demo/pipe/method`            | `@UsePipes` on the method, `@Transform`                                                                                                                              |
| PATCH  | `/demo/pipe/global`            | Global pipe, `@AtLeastOneField`                                                                                                                                      |

## Notes

- Responses: every object response gets `success: true` and `statusCode` (`ResponseInterceptor`). Lists come back as `{ count, limit, pages, currentPage, docs }`.
- `main.ts` uses `ValidationPipe({ transform: true })`, so query and form-data text becomes numbers and the DTO defaults work (`page = 1`, `limit = 10`, `stock = 0`).
- Status: `DeleteStatusEnum` is `ARCHIVE = 0` and `ACTIVE = 1` for brand, category and product. Public routes only see active documents. The hooks come from `addStatusHooks` (`common/utils/status.hooks.ts`).
- Brand and Category: the name is unique ignoring case (a category name is unique under the same parent). The slug comes from the name and gets `-2`, `-3` on a collision. A category can have a `parentId` (the app walks up the parents, so a loop gives `Circular parent reference`) and many `brandIds`.
- Freeze and delete rules: a brand or category cannot be frozen while any product uses it (`409`). A category cannot be frozen while it has active children. Restore needs an active parent. Delete only works on a frozen document with no products (and no child categories). Deleting a brand removes it from `categories.brandIds`.
- Product: `finalPrice = salePrice - salePrice * discountPercent / 100` (2 decimals). `salePrice` must be greater than or equal to `originalPrice` (`IsGTE`). `image` and `gallery` are saved in the bucket under `Products/<assetsId>/`, the database keeps the keys, and a new upload replaces and deletes the old files.
- Cart: one cart per user. It stores `productId` and `quantity` only, and each `GET /cart` reads the live product price. Stock is checked on add and on update. Lines for deleted, frozen or out of stock products are flagged `available: false` with a `reason` and are not counted in `total`. See `PLAN.md` for price snapshots and guest cart merge.
- Names in the assignment and in the code: AuthGuard is `AuthenticationGuard`, RolesGuard is `AuthorizationGuard`, `@Roles()` is `@Role()`. `@Auth(role, tokenType)` applies both guards, `@User()` reads `req.user`.
- Roles: `USER = 0`, `ADMIN = 1`. A route needs a role and higher roles pass (`user.role >= required`). An admin is made by setting `role: 1` in MongoDB.
- Tokens: access and refresh tokens have different secrets per role. Both tokens of one login share a `jti`. Logout `ONLY` saves the `jti` in Redis (revoked). Logout `ALL`, password change, reset password and freeze set `changeCredentialsTime`, which kills older tokens.
- OTP: the code is hashed in Redis (2 minutes). One active code per email, 3 codes per hour, 5 wrong tries lock the code.
- `SharedAuthModule` is `@Global()`: Redis client, `CacheService`, `EmailService`, `EmailEvent`, `TokenService`, `JwtService`, `UserRepository`, `SecurityService`, `OAuth2Client`.
- Pipes: global (`main.ts`), class (`AuthenticationController`, `UserController`), method and param (demo routes).
- CORS: `ORIGINS` (comma separated) or all origins when empty.
- Hooks (`user.model.ts`): hash password and encrypt phone on save, hide archived users on find, soft delete on update/delete (`paranoid: false` and `force: true` skip the hooks).
- The password is never returned. The phone is encrypted in the database and decrypted in `GET /user`.
- Interceptors (`common/interceptor`): `WatchInterceptor` logs the route and its execution time, also when the route fails (`finalize`). `LanguageInterceptor` reads `Accept-Language` (`en`, `ar`), then the saved `user.lang`, then `en`, into `req.language`, `@Language()` reads it. `ResponseInterceptor` adds `success` and `statusCode` to every object response. The last two are global (`APP_INTERCEPTOR` in `AppModule`).
- Upload: `FileInterceptor` or `FilesInterceptor` runs Multer (`localFileUpload`, memory storage, 5 MB), then `MulterInterceptor({ validation })` checks that a file exists and reads its real type from the bytes (`file-type`), so a renamed text file is rejected with `invalid file format`.
- S3 (`CloudService`): user files go to `<APPLICATION_NAME>/user/<id>/` and `.../cover/`. The bucket stays private, the app returns signed links for the user images. The database keeps only the keys (`profilePicture`, `profileCoverPictures`). Replacing or deleting an image removes the old file, and deleting an account removes its folder. Brand, category and product images are saved under `Brands/`, `Categories/` and `Products/`, and their responses return the keys.
- Project is ESM (`"type": "module"`): relative imports end in `.js`.
- Tests: `npm test` (unit), `npm run test:e2e` (fake database, Redis, email and S3, catalog services mocked)

## Postman Documentation
