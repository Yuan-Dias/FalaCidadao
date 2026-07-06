import process from 'node:process';

const formatTimestamp = (): string => new Date().toISOString();

const logger = {
    info: (message: string, ...args: unknown[]) => {
        console.log(`[${formatTimestamp()}] [INFO] ${message}`, ...args);
    },
    warn: (message: string, ...args: unknown[]) => {
        console.warn(`[${formatTimestamp()}] [WARN] ${message}`, ...args);
    },
    error: (message: string, ...args: unknown[]) => {
        console.error(`[${formatTimestamp()}] [ERROR] ${message}`, ...args);
    },
    debug: (message: string, ...args: unknown[]) => {
        if (process.env.NODE_ENV === 'development') {
            console.debug(`[${formatTimestamp()}] [DEBUG] ${message}`, ...args);
        }
    }
};

export default logger;