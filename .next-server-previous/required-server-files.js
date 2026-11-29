self.__SERVER_FILES_MANIFEST={
  "version": 1,
  "config": {
    "env": {
      "NEXT_PUBLIC_APP_VERSION": "0.1.0",
      "NEXT_PUBLIC_APP_BUILD_DATE": "2026-11-29"
    },
    "webpack": null,
    "typescript": {
      "ignoreBuildErrors": false
    },
    "typedRoutes": false,
    "distDir": ".next-server",
    "cleanDistDir": true,
    "assetPrefix": "",
    "cacheMaxMemorySize": 52428800,
    "configOrigin": "next.config.ts",
    "useFileSystemPublicRoutes": true,
    "generateEtags": true,
    "pageExtensions": [
      "tsx",
      "ts",
      "jsx",
      "js"
    ],
    "poweredByHeader": true,
    "compress": true,
    "images": {
      "deviceSizes": [
        640,
        750,
        828,
        1080,
        1200,
        1920,
        2048,
        3840
      ],
      "imageSizes": [
        32,
        48,
        64,
        96,
        128,
        256,
        384
      ],
      "path": "/_next/image",
      "loader": "default",
      "loaderFile": "",
      "domains": [],
      "disableStaticImages": false,
      "minimumCacheTTL": 14400,
      "formats": [
        "image/webp"
      ],
      "maximumRedirects": 3,
      "maximumResponseBody": 50000000,
      "dangerouslyAllowLocalIP": false,
      "dangerouslyAllowSVG": false,
      "contentSecurityPolicy": "script-src 'none'; frame-src 'none'; sandbox;",
      "contentDispositionType": "attachment",
      "localPatterns": [
        {
          "pathname": "**",
          "search": ""
        }
      ],
      "remotePatterns": [],
      "qualities": [
        75
      ],
      "unoptimized": false,
      "customCacheHandler": false
    },
    "devIndicators": {
      "position": "bottom-left"
    },
    "onDemandEntries": {
      "maxInactiveAge": 60000,
      "pagesBufferLength": 5
    },
    "basePath": "",
    "sassOptions": {},
    "trailingSlash": false,
    "i18n": null,
    "productionBrowserSourceMaps": false,
    "excludeDefaultMomentLocales": true,
    "reactProductionProfiling": false,
    "reactStrictMode": null,
    "reactMaxHeadersLength": 6000,
    "httpAgentOptions": {
      "keepAlive": true
    },
    "logging": {
      "serverFunctions": true,
      "browserToTerminal": "warn"
    },
    "compiler": {},
    "expireTime": 31536000,
    "staticPageGenerationTimeout": 60,
    "modularizeImports": {
      "@mui/icons-material": {
        "transform": "@mui/icons-material/{{member}}"
      },
      "lodash": {
        "transform": "lodash/{{member}}"
      }
    },
    "outputFileTracingRoot": "C:\\projects\\rahyar\\rahyar-front",
    "cacheComponents": false,
    "cacheLife": {
      "default": {
        "stale": 300,
        "revalidate": 900,
        "expire": 4294967294
      },
      "seconds": {
        "stale": 30,
        "revalidate": 1,
        "expire": 60
      },
      "minutes": {
        "stale": 300,
        "revalidate": 60,
        "expire": 3600
      },
      "hours": {
        "stale": 300,
        "revalidate": 3600,
        "expire": 86400
      },
      "days": {
        "stale": 300,
        "revalidate": 86400,
        "expire": 604800
      },
      "weeks": {
        "stale": 300,
        "revalidate": 604800,
        "expire": 2592000
      },
      "max": {
        "stale": 300,
        "revalidate": 2592000,
        "expire": 31536000
      }
    },
    "cacheHandlers": {},
    "experimental": {
      "appNewScrollHandler": false,
      "useSkewCookie": false,
      "cssChunking": true,
      "multiZoneDraftMode": false,
      "appNavFailHandling": false,
      "prerenderEarlyExit": true,
      "serverMinification": true,
      "linkNoTouchStart": false,
      "caseSensitiveRoutes": false,
      "cachedNavigations": false,
      "partialFallbacks": false,
      "dynamicOnHover": false,
      "varyParams": false,
      "prefetchInlining": false,
      "preloadEntriesOnStart": true,
      "clientRouterFilter": true,
      "clientRouterFilterRedirects": false,
      "fetchCacheKeyPrefix": "",
      "proxyPrefetch": "flexible",
      "optimisticClientCache": true,
      "manualClientBasePath": false,
      "cpus": 7,
      "memoryBasedWorkersCount": false,
      "imgOptConcurrency": null,
      "imgOptTimeoutInSeconds": 7,
      "imgOptMaxInputPixels": 268402689,
      "imgOptSequentialRead": null,
      "isrFlushToDisk": true,
      "workerThreads": false,
      "optimizeCss": false,
      "nextScriptWorkers": false,
      "scrollRestoration": false,
      "externalDir": false,
      "disableOptimizedLoading": false,
      "gzipSize": true,
      "craCompat": false,
      "esmExternals": true,
      "fullySpecified": false,
      "swcTraceProfiling": false,
      "forceSwcTransforms": false,
      "largePageDataBytes": 128000,
      "typedEnv": false,
      "parallelServerCompiles": false,
      "parallelServerBuildTraces": false,
      "ppr": false,
      "authInterrupts": false,
      "webpackMemoryOptimizations": false,
      "optimizeServerReact": true,
      "strictRouteTypes": false,
      "viewTransition": false,
      "removeUncaughtErrorAndRejectionListeners": false,
      "validateRSCRequestHeaders": false,
      "staleTimes": {
        "dynamic": 0,
        "static": 300
      },
      "reactDebugChannel": true,
      "serverComponentsHmrCache": true,
      "staticGenerationMaxConcurrency": 8,
      "staticGenerationMinPagesPerWorker": 25,
      "transitionIndicator": false,
      "gestureTransition": false,
      "inlineCss": false,
      "useCache": false,
      "globalNotFound": false,
      "browserDebugInfoInTerminal": "warn",
      "lockDistDir": true,
      "proxyClientMaxBodySize": 10485760,
      "hideLogsAfterAbort": false,
      "mcpServer": true,
      "turbopackFileSystemCacheForDev": true,
      "turbopackFileSystemCacheForBuild": false,
      "turbopackInferModuleSideEffects": true,
      "turbopackPluginRuntimeStrategy": "childProcesses",
      "optimizePackageImports": [
        "lucide-react",
        "date-fns",
        "lodash-es",
        "ramda",
        "antd",
        "react-bootstrap",
        "ahooks",
        "@ant-design/icons",
        "@headlessui/react",
        "@headlessui-float/react",
        "@heroicons/react/20/solid",
        "@heroicons/react/24/solid",
        "@heroicons/react/24/outline",
        "@visx/visx",
        "@tremor/react",
        "rxjs",
        "@mui/material",
        "@mui/icons-material",
        "recharts",
        "react-use",
        "effect",
        "@effect/schema",
        "@effect/platform",
        "@effect/platform-node",
        "@effect/platform-browser",
        "@effect/platform-bun",
        "@effect/sql",
        "@effect/sql-mssql",
        "@effect/sql-mysql2",
        "@effect/sql-pg",
        "@effect/sql-sqlite-node",
        "@effect/sql-sqlite-bun",
        "@effect/sql-sqlite-wasm",
        "@effect/sql-sqlite-react-native",
        "@effect/rpc",
        "@effect/rpc-http",
        "@effect/typeclass",
        "@effect/experimental",
        "@effect/opentelemetry",
        "@material-ui/core",
        "@material-ui/icons",
        "@tabler/icons-react",
        "mui-core",
        "react-icons/ai",
        "react-icons/bi",
        "react-icons/bs",
        "react-icons/cg",
        "react-icons/ci",
        "react-icons/di",
        "react-icons/fa",
        "react-icons/fa6",
        "react-icons/fc",
        "react-icons/fi",
        "react-icons/gi",
        "react-icons/go",
        "react-icons/gr",
        "react-icons/hi",
        "react-icons/hi2",
        "react-icons/im",
        "react-icons/io",
        "react-icons/io5",
        "react-icons/lia",
        "react-icons/lib",
        "react-icons/lu",
        "react-icons/md",
        "react-icons/pi",
        "react-icons/ri",
        "react-icons/rx",
        "react-icons/si",
        "react-icons/sl",
        "react-icons/tb",
        "react-icons/tfi",
        "react-icons/ti",
        "react-icons/vsc",
        "react-icons/wi"
      ],
      "trustHostHeader": false,
      "isExperimentalCompile": false
    },
    "htmlLimitedBots": "[\\w-]+-Google|Google-[\\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight",
    "bundlePagesRouterDependencies": false,
    "configFileName": "next.config.ts",
    "outputFileTracingIncludes": {
      "/api/provinces/isfahan/systems": [
        "./src/province-backup/ESF-systems.xlsx"
      ],
      "/api/provinces/isfahan/sites": [
        "./src/province-backup/ESF-sites.xlsx"
      ],
      "/api/rahcom/bill-identifiers": [
        "./src/province-backup/ESF-electricity.xlsx"
      ]
    },
    "turbopack": {
      "root": "C:\\projects\\rahyar\\rahyar-front"
    },
    "distDirRoot": ".next-server",
    "_originalRedirects": [
      {
        "source": "/dashboard/notifications",
        "destination": "/dashboard/events",
        "permanent": true
      },
      {
        "source": "/dashboard/messages",
        "destination": "/dashboard/events?tab=announcements",
        "permanent": true
      },
      {
        "source": "/dashboard/history",
        "destination": "/dashboard/events?tab=history",
        "permanent": true
      },
      {
        "source": "/dashboard/activity",
        "destination": "/dashboard/events?tab=activity",
        "permanent": true
      },
      {
        "source": "/supply",
        "destination": "/commerce",
        "permanent": true
      },
      {
        "source": "/supply/:path*",
        "destination": "/commerce/:path*",
        "permanent": true
      },
      {
        "source": "/commercial/:path*",
        "destination": "/commerce/:path*",
        "permanent": true
      },
      {
        "source": "/hr/:path*",
        "destination": "/human-resources/:path*",
        "permanent": true
      },
      {
        "source": "/tickets/:path*",
        "destination": "/support/:path*",
        "permanent": true
      },
      {
        "source": "/crm",
        "destination": "/commerce",
        "permanent": true
      },
      {
        "source": "/crm/sales",
        "destination": "/commerce/sales",
        "permanent": true
      },
      {
        "source": "/inventory",
        "destination": "/commerce/inventory",
        "permanent": true
      },
      {
        "source": "/inventory/purchasing",
        "destination": "/commerce/purchasing",
        "permanent": true
      },
      {
        "source": "/purchases",
        "destination": "/commerce/purchasing",
        "permanent": true
      },
      {
        "source": "/sales",
        "destination": "/commerce/sales",
        "permanent": true
      },
      {
        "source": "/analysis",
        "destination": "/statistics",
        "permanent": true
      },
      {
        "source": "/reports",
        "destination": "/statistics/reports",
        "permanent": true
      },
      {
        "source": "/reports/:path*",
        "destination": "/statistics/reports/:path*",
        "permanent": true
      },
      {
        "source": "/business-intelligence",
        "destination": "/statistics/business-intelligence",
        "permanent": true
      },
      {
        "source": "/business-intelligence/:path*",
        "destination": "/statistics/business-intelligence/:path*",
        "permanent": true
      }
    ]
  },
  "appDir": "C:\\projects\\rahyar\\rahyar-front",
  "relativeAppDir": "",
  "files": [
    ".next-server\\package.json",
    ".next-server\\routes-manifest.json",
    ".next-server\\server\\pages-manifest.json",
    ".next-server\\build-manifest.json",
    ".next-server\\prerender-manifest.json",
    ".next-server\\server\\functions-config-manifest.json",
    ".next-server\\server\\middleware-manifest.json",
    ".next-server\\server\\middleware-build-manifest.js",
    ".next-server\\server\\app-paths-manifest.json",
    ".next-server\\app-path-routes-manifest.json",
    ".next-server\\server\\server-reference-manifest.js",
    ".next-server\\server\\server-reference-manifest.json",
    ".next-server\\server\\prefetch-hints.json",
    ".next-server\\BUILD_ID",
    ".next-server\\server\\next-font-manifest.js",
    ".next-server\\server\\next-font-manifest.json",
    ".next-server\\required-server-files.json"
  ],
  "ignore": []
}