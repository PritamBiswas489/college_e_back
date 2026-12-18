export class Container {
  constructor() {
    this.providers = new Map();
    this.instances = new Map();
  }

  register(name, provider, options = {}) {
    this.providers.set(name, { provider, singleton: options.singleton !== false });
    return this;
  }

  resolve(name) {
    const registration = this.providers.get(name);
    if (!registration) {
      throw new Error(`No provider registered for "${name}"`);
    }

    if (registration.singleton && this.instances.has(name)) {
      return this.instances.get(name);
    }

    const instance = typeof registration.provider === "function"
      ? new registration.provider()
      : registration.provider;

    if (registration.singleton) {
      this.instances.set(name, instance);
    }
    return instance;
  }

  resolveClass(controllerClass) {
    const dependencies = controllerClass.dependencies || [];
    const injected = dependencies.map((name) => this.resolve(name));
    return new controllerClass(...injected);
  }
}
