// The product's name, as people see it. It is written once, as "productName" in package.json;
// the build hands it to the screens under this name (scripts/build.mjs), the inside reads it with
// app.getName(), and the Windows setup file gets it in its Config (scripts/build-setup.mjs).
// Never type the name anywhere else.
declare const __PRODUCT_NAME__: string;

