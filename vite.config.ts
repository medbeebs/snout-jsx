import { JsxEmit } from "typescript";
import { defineConfig } from "vite";
import dts from "vite-plugin-dts";

export default defineConfig({
    build: {
        lib: {
            entry: {
                index: "./src/index.ts",
                "jsx-runtime": "./src/jsx-runtime.ts",
            },
            formats: ["es", "cjs"],
        },
        rollupOptions: {
            external: [],
        },
    },
    plugins: [
        dts({
            include: ["src"],
            compilerOptions: {
                jsx: JsxEmit.ReactJSX,
            },
            rollupTypes: true,
        }),
    ],
});
