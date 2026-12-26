export class APIKeyError extends Error {
  constructor() {
    super();
    this.name = "APIKeyError";
  }
}

export class AuthenticationError extends Error {
  constructor() {
    super();
    this.name = "AuthenticationError";
  }
}

export class BuildError extends Error {
  constructor() {
    super();
    this.name = "BuildError";
  }
}

export class DeploymentError extends Error {
  constructor() {
    super();
    this.name = "DeploymentError";
  }
}

export class DockerBuildError extends Error {
  constructor(public readonly exitCode: number | null) {
    super();
    this.name = "DockerBuildError";
  }
}

export class DockerNotFoundError extends Error {
  constructor() {
    super();
    this.name = "DockerNotFoundError";
  }
}

export class FileError extends Error {
  constructor(
    public readonly path: string,
    message: string,
  ) {
    super(message);
    this.name = "FileError";
  }
}

export class ImageTooLargeError extends Error {
  constructor() {
    super();
    this.name = "ImageTooLargeError";
  }
}

export class ImageUploadError extends Error {
  constructor() {
    super();
    this.name = "ImageUploadError";
  }
}

export class MissingSettingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MissingSettingError";
  }
}

export class ProjectIDConflictError extends Error {
  constructor() {
    super();
    this.name = "ProjectIDConflictError";
  }
}

export class ProjectIDError extends Error {
  constructor() {
    super();
    this.name = "ProjectIDError";
  }
}

export class RateLimitError extends Error {
  constructor() {
    super();
    this.name = "RateLimitError";
  }
}
export class RequestError extends Error {
  constructor(public readonly type: string) {
    super();
    this.name = "RequestError";
  }
}

export class ResponseBodyError extends Error {
  constructor() {
    super();
    this.name = "ResponseBodyError";
  }
}

export class StatusCodeError extends Error {
  constructor(public readonly statusCode: number) {
    super();
    this.name = "StatusCodeError";
  }
}
