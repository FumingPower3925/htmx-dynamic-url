(() => {
    function resolvePath(originalPath, element) {
        if (typeof originalPath !== 'string' || !originalPath.includes('{')) {
            return null;
        }

        const regex = /\{([^}]+)\}/g;

        if (!regex.test(originalPath)) {
            regex.lastIndex = 0;
            return null;
        }
        regex.lastIndex = 0;

        const resolver = typeof htmx.config.dynamicUrlResolver === 'function' ? htmx.config.dynamicUrlResolver : null;
        const allowFallback = htmx.config.dynamicUrlAllowWindowFallback === true;
        let pathChanged = false;

        const resolveValue = (varName) => {
            let value;
            let resolved = false;

            if (resolver) {
                try {
                    const resolvedValue = resolver(varName, element);
                    if (resolvedValue !== undefined) {
                        value = resolvedValue;
                        resolved = true;
                    }
                } catch (e) {
                    console.error(`dynamic-url: Error in resolver function for "${varName}"`, e);
                }
            }

            if (!resolved && allowFallback) {
                try {
                    let current = window;
                    const parts = varName.split('.');
                    let found = true;
                    for (const part of parts) {
                        if (current === null || current === undefined || !Object.prototype.hasOwnProperty.call(current, part)) {
                            found = false;
                            break;
                        }
                        current = current[part];
                    }

                    if (found) {
                        const fallbackValue = (current && typeof current.get === 'function') ? current.get() : current;
                        if (fallbackValue !== undefined) {
                            value = fallbackValue;
                            resolved = true;
                        }
                    }
                } catch (e) {
                    console.error(`dynamic-url: Error during window fallback for "${varName}"`, e);
                    resolved = false;
                }
            }

            if (resolved) {
                const stringValue = String(value);
                if (stringValue === '.' || stringValue === '..') {
                    console.warn(`dynamic-url: Refusing dot-segment value "${stringValue}" for "${varName}".`);
                    return { resolved: false };
                }
                return { resolved: true, value: stringValue };
            } else {
                console.warn(`dynamic-url: Could not resolve "${varName}". Resolver: ${resolver ? 'tried' : 'none'}, Fallback: ${allowFallback ? 'enabled' : 'disabled'}.`);
                return { resolved: false };
            }
        };

        const finalPath = originalPath.replace(regex, (match, varName) => {
            const result = resolveValue(varName);
            if (result.resolved) {
                pathChanged = true;
                return encodeURIComponent(result.value);
            }
            return match;
        });

        return pathChanged ? finalPath : null;
    }

    if (typeof htmx.registerExtension === 'function') {
        htmx.registerExtension('dynamic-url', {
            htmx_config_request: function (elt, detail) {
                const request = detail && detail.ctx && detail.ctx.request;
                if (!request || request.method === 'DIALOG' || typeof request.action !== 'string') {
                    return;
                }
                if (request.action.startsWith('js:') || request.action.startsWith('javascript:')) {
                    return;
                }

                const finalPath = resolvePath(request.action, elt || detail.ctx.sourceElement);
                if (finalPath !== null) {
                    request.action = finalPath;
                }
            }
        });
    } else if (typeof htmx.defineExtension === 'function') {
        htmx.defineExtension('dynamic-url', {
            onEvent: function (name, evt) {
                if (name !== "htmx:configRequest") {
                    return;
                }

                const finalPath = resolvePath(evt.detail.path, evt.detail.elt);
                if (finalPath !== null) {
                    evt.detail.path = finalPath;
                }
            }
        });
    }
})();
