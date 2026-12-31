# Category, Brand & Cart Notes

Category and Brand are implemented (`modules/category`, `modules/brand`). The cart actions are implemented too (`modules/cart`), and the design notes for what comes later (price snapshots, guest cart merge) are in section 6. Each module has `controller`, `service`, `module`, `dto/`, a model in `src/model/` and a repository in `src/common/repository/` that extends `BaseRepository`.

---

## 1. Schema Design

### Brand (`brand.model.ts`)

| Field | Type | Rules |
| ----- | ---- | ----- |
| `name` | String | required, trim, 2-50 chars. Unique ignoring case (checked in the service) |
| `slug` | String | required, **unique index**, built from `name` |
| `image` | String | required, S3 key |
| `assetsId` | String | folder id in the bucket (`Brands/<assetsId>/`) |
| `status` | Number | `DeleteStatusEnum`: `ARCHIVE = 0`, `ACTIVE = 1` (default `ACTIVE`) |
| `createdBy`, `updatedBy` | ObjectId, ref `User` | the admin who created or changed it |
| `createdAt`, `updatedAt` | Date | `timestamps: true` |

Index: `{ status: 1, createdAt: -1 }`.

### Category (`category.model.ts`)

Same fields as Brand, plus:

| Field | Type | Rules |
| ----- | ---- | ----- |
| `parentId` | ObjectId, ref `Category` | optional. No parent means a root category (nested hierarchy) |
| `brandIds` | ObjectId[], ref `Brand` | optional list of brands |

Indexes: `{ parentId: 1, status: 1 }`, `{ status: 1, createdAt: -1 }`.

The name is unique only under the same parent, so `Shoes` can exist under `Men` and under `Women`. The slug stays unique for all categories.

### Product (`product.model.ts`)

`categoryId` and `brandId` point to the category and the brand. Indexes: `{ brandId, status }`, `{ categoryId, status }`, `{ status, createdAt }`.

### Soft delete (`addStatusHooks`)

- `find`, `findOne`, `countDocuments`: hide `ARCHIVE` unless the filter has `paranoid: false`.
- `deleteOne`, `deleteMany`, `findOneAndDelete`: only archived documents are deleted, unless the filter has `force: true`.

### Slug (`common/utils/text.ts`)

`slugify` lowercases, removes accents and keeps Arabic and Latin letters and numbers (`Nike Air!` becomes `nike-air`). On a collision `uniqueSlug` adds `-2`, `-3`.

---

## 2. Endpoints & Roles

Reads are public, writes need `@Auth(RoleEnum.ADMIN)`. Admin read routes are declared before `:id` so `admin` is not read as an id.

| Method | Route | Role |
| ------ | ----- | ---- |
| POST | `/brand`, `/category` | ADMIN |
| GET | `/brand`, `/category` | Public (active only) |
| GET | `/brand/admin`, `/category/admin` | ADMIN (archived too, `status` filter) |
| GET | `/brand/admin/:id`, `/category/admin/:id` | ADMIN |
| GET | `/brand/:id`, `/category/:id` | Public |
| PATCH | `/brand/:id`, `/category/:id` | ADMIN |
| PATCH | `/brand/:id/status`, `/category/:id/status` | ADMIN (freeze or restore) |
| DELETE | `/brand/:id`, `/category/:id` | ADMIN (frozen documents only) |

Create and update are form-data (`image` file). Category also takes `parentId` and `brandIds`. `401` without a token, `403` with a `USER` token.

---

## 3. DTOs & Validation

class-validator with the global `ValidationPipe({ transform: true })`.

| DTO | Fields |
| --- | ------ |
| `CreateBrandDto`, `UpdateBrandDto` | `name` (`@Trim`, `@Length(2, 50)`) |
| `CreateCategoryDto`, `UpdateCategoryDto` | `name`, `parentId?` (`@IsMongoId`), `brandIds?` (`@IsArray`, `@ArrayUnique`, `@IsMongoId({ each: true })`) |
| `Change...StatusDto` | `status` (`@IsEnum(DeleteStatusEnum)`, text becomes a number) |
| `FindAll...Dto` | `page` (default 1), `limit` (default 10, max 100), `search?`, `status?` (admin), `parentId?` and `brandId?` for categories |
| `BrandIdDto`, `CategoryIdDto` | the id param (`@IsMongoId`) |

Form-data sends one value as text and many as repeated fields, so `brandIds` is turned into a list. The text `null` in `parentId` (or an empty value) moves a category to the root.

---

## 4. Business Logic & Edge Cases

### Create and update

- `createdBy` and `updatedBy` come from `@User()`, never from the body.
- Duplicate names: `409 "Brand already exists"` or `"Category already exists"`. The check ignores case and also looks at frozen documents.
- Slug collision (`Nike Air` and `Nike-Air`): the second slug gets `-2`.
- A name with no letters or numbers (`***`) is `400`.
- Category parent: it must exist and be active (`404 "Parent category not found"`). A category cannot be its own parent (`400`). The service walks up the parents and a loop gives `400 "Circular parent reference"`.
- `brandIds` must exist (`404 "One or more brands not found"`).
- Update needs at least one field. A new image replaces the old one and the old file is deleted. If saving fails, the new upload is deleted again.

### Freeze, restore, delete

- Freeze (`status 0`) is blocked with `409` while any product uses the brand or category. A category with active children cannot be frozen.
- Restore (`status 1`) of a category needs an active parent.
- Delete only works on a frozen document, with no products, and for a category with no children. It also deletes the bucket folder. Deleting a brand removes it from `categories.brandIds`.

### Product link

- `POST /product` and `PATCH /product/:id` check that the category and brand exist and are active (`404` otherwise).
- Freeze is blocked while products use a category or brand, so a product never points to a frozen one.

---

## 5. Cart (implemented)

| Method | Route | What it does |
| ------ | ----- | ------------ |
| POST | `/cart` | `{ productId, quantity }`. Add the product, or set the quantity if it is already in the cart |
| PATCH | `/cart/items` | `{ productIds: [] }`. Remove those products |
| DELETE | `/cart` | Delete the whole cart |
| GET | `/cart` | The cart with every product filled in |

The controller uses `@Auth()` on the class, so every route needs a logged in user. The model has a unique `userId`, so a user has one cart. Two first adds at the same time give `409 "Cart is busy, try again"`. `CartService` has `create`, `removeItems`, `remove`, `findOne` and a private `verifyProductStock`.

The four assignment actions map like this: get cart = `GET /cart`, add item and update quantity = `POST /cart` (same product sets the quantity), remove item = `PATCH /cart/items` with one id, clear cart = `DELETE /cart`.

---

## 6. Cart Design Notes

### Stock validation

- `verifyProductStock` finds the product with `_id`, `stock >= quantity` and an active status (the hook adds it). No match gives `404 "Product not found or out of stock"`.
- Add and update use the same check, with the new quantity (the quantity is the final amount, not an extra amount).
- The cart does not hold (reserve) stock. Stock can change after the add, so the final stock check and the stock decrease belong to the order step.

### Price snapshots

- The cart stores only `productId` and `quantity`. `GET /cart` fills in the product, so the user always sees the live `finalPrice`.
- A snapshot belongs to the order: when an order is created, the price, name and image of each line are copied into the order line. Later price changes then do not change old orders.

### Inactive and deleted products

- A frozen (archived) product stays in `GET /cart` with `status: 0`, so the user can see it and remove it. It cannot be added again.
- A deleted product is skipped in `GET /cart`. Its old line is still stored until the user removes it with `PATCH /cart/items` or deletes the cart.
- The product is filled in without `createdBy`, `updatedBy` and `notifyUsers`, like the public product routes.
- The order step must skip or reject frozen, deleted and out of stock lines.

### Guest to user cart merge (design only)

- A guest has no token, so the cart lives in the browser (a list of `productId` and `quantity`).
- After login, the client sends that list once (for example `POST /cart/merge`).
- For each line: if the product is already in the user cart, add the quantities, otherwise add the line. Then cap the quantity at the stock and skip products that are missing or frozen.
- The merge should run once per login, and the client clears its local cart after a success.

---

## 7. Tests

- Unit: text utils, `addStatusHooks`, `IsGTE`, `BaseRepository`, all DTOs, `BrandService`, `CategoryService`, `ProductService`, `CartService`, `WatchInterceptor` and `LanguageInterceptor`.
- e2e (fake database, services mocked): roles (`401`, `403`), uploads, validation and response shape for brand, category, product and cart routes.
