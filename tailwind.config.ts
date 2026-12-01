import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
        "graph-bg": "hsl(var(--graph-bg))",
        "node-glow": "hsl(var(--node-glow))",
        surface: "color-mix(in srgb, var(--sidra-bg-surface) calc(<alpha-value> * 100%), transparent)",
        elevated: "color-mix(in srgb, var(--sidra-bg-elevated) calc(<alpha-value> * 100%), transparent)",
        success: {
          DEFAULT: "color-mix(in srgb, var(--sidra-success) calc(<alpha-value> * 100%), transparent)",
          subtle: "color-mix(in srgb, var(--sidra-success-subtle) calc(<alpha-value> * 100%), transparent)",
        },
        warning: {
          DEFAULT: "color-mix(in srgb, var(--sidra-warning) calc(<alpha-value> * 100%), transparent)",
          subtle: "color-mix(in srgb, var(--sidra-warning-subtle) calc(<alpha-value> * 100%), transparent)",
        },
        danger: {
          DEFAULT: "color-mix(in srgb, var(--sidra-danger) calc(<alpha-value> * 100%), transparent)",
          subtle: "color-mix(in srgb, var(--sidra-danger-subtle) calc(<alpha-value> * 100%), transparent)",
        },
        info: {
          DEFAULT: "color-mix(in srgb, var(--sidra-info) calc(<alpha-value> * 100%), transparent)",
          subtle: "color-mix(in srgb, var(--sidra-info-subtle) calc(<alpha-value> * 100%), transparent)",
        },
      },
      fontFamily: {
        sans: ["var(--sidra-font-ui)", "sans-serif"],
        prose: ["var(--sidra-font-prose)", "serif"],
        heading: ["var(--sidra-font-heading)", "sans-serif"],
        mono: ["var(--sidra-font-mono)", "monospace"],
        display: ["var(--sidra-font-display)", "sans-serif"],
        graph: ["var(--sidra-font-graph)", "sans-serif"],
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        xs: "calc(var(--radius) - 6px)",
      },
      boxShadow: {
        xs: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
      },
      backdropBlur: {
        xs: "2px",
      },
      dropShadow: {
        xs: "0 1px 1px rgb(0 0 0 / 0.05)",
      },
      opacity: {
        "8": "0.08",
        "12": "0.12",
        "98": "0.98",
      },
      spacing: {
        "0.2": "0.05rem",
        "4.5": "1.125rem",
        "6.5": "1.625rem",
        "7.5": "1.875rem",
        "84": "21rem",
        "88": "22rem",
      },
      ringWidth: {
        "1.5": "1.5px",
      },
      keyframes: {
        "accordion-down": {
          from: {
            height: "0",
          },
          to: {
            height: "var(--radix-accordion-content-height)",
          },
        },
        "accordion-up": {
          from: {
            height: "var(--radix-accordion-content-height)",
          },
          to: {
            height: "0",
          },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "fade-in": "fade-in 0.15s ease-out",
      },
    },
  },
  plugins: [tailwindcssAnimate],
} satisfies Config;
