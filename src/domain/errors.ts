/**
 * Base class for domain and application errors. Extends the built‑in
 * Error object and carries an HTTP status code to allow the HTTP layer
 * to map errors to appropriate responses. Use subclassing to define
 * specific error semantics.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  constructor(message: string, statusCode: number, code: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/** Raised when attempting to create or update a client with an email that
 * already exists in the system. Results in a 409 Conflict response. */
export class EmailAlreadyExistsError extends AppError {
  constructor() {
    super('E‑mail already exists', 409, 'EMAIL_EXISTS');
  }
}

/** Raised when a requested client cannot be found. Results in a 404 Not Found
 * response. */
export class ClientNotFoundError extends AppError {
  constructor() {
    super('Client not found', 404, 'CLIENT_NOT_FOUND');
  }
}

/** Raised when attempting to add a favourite product that already exists for
 * the given client. Results in a 409 Conflict response. */
export class FavoriteAlreadyExistsError extends AppError {
  constructor() {
    super('Product already in favourites', 409, 'FAVORITE_EXISTS');
  }
}

/** Raised when attempting to remove or retrieve a favourite that does not
 * exist. Results in a 404 Not Found response. */
export class FavoriteNotFoundError extends AppError {
  constructor() {
    super('Favourite not found', 404, 'FAVORITE_NOT_FOUND');
  }
}

/** Raised when a product requested from the external FakeStore API does not
 * exist. Consumers should treat this as a 404 Not Found response. */
export class ProductNotFoundError extends AppError {
  constructor() {
    super('Product not found', 404, 'PRODUCT_NOT_FOUND');
  }
}

/** Raised when authentication fails or credentials are missing. Results in
 * a 401 Unauthorized response. */
export class UnauthorizedError extends AppError {
  constructor() {
    super('Unauthorized', 401, 'UNAUTHORIZED');
  }
}

/** Raised when authenticated user lacks permission (authorization failure). 403 */
export class ForbiddenError extends AppError {
  constructor() {
    super('Forbidden', 403, 'FORBIDDEN');
  }
}
