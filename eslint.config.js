import js from "@eslint/js";

export default [
    js.configs.recommended,
    {
        languageOptions: {
            ecmaVersion: 2023,
            sourceType: "module",
            globals: {
                console: "readonly",
                process: "readonly",
                setTimeout: "readonly",
                clearTimeout: "readonly",
                setInterval: "readonly",
                clearInterval: "readonly",
                WebSocket: "readonly",
                document: "readonly",
                window: "readonly",
                alert: "readonly",
                URL: "readonly",
                Buffer: "readonly",
                __dirname: "readonly",
                notifyEvent: "readonly",
                closeExamWindow: "readonly",
            },
        },
        rules: {
            "no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
            "no-console": "off",
            "prefer-const": "error",
            "no-var": "error",
        },
    },
    {
        ignores: ["node_modules/", "**/node_modules/"],
    },
];
