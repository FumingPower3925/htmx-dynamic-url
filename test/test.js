import { expect } from 'chai';

describe('Dynamic URL Extension', function() {
    var isHtmx4 = typeof htmx.registerExtension === 'function';
    var initialResolver = htmx.config.dynamicUrlResolver;
    var initialFallback = htmx.config.dynamicUrlAllowWindowFallback;

    function expectedUnresolved(path) {
        return isHtmx4 ? path.replace(/\{/g, '%7B').replace(/\}/g, '%7D') : path;
    }

    function getDispatchedPath(elt) {
        return new Promise(resolve => {
            if (isHtmx4) {
                const listener = function(evt) {
                    if (evt.detail && evt.detail.ctx && evt.detail.ctx.sourceElement === elt) {
                        evt.preventDefault();
                        document.body.removeEventListener('htmx:before:request', listener);
                        resolve(evt.detail.ctx.request.action);
                    }
                };
                document.body.addEventListener('htmx:before:request', listener);
            } else {
                const listener = function(evt) {
                    if (evt.detail.elt === elt || evt.detail.requestConfig?.elt === elt) {
                        evt.preventDefault();
                        document.body.removeEventListener('htmx:beforeRequest', listener);
                        resolve(evt.detail.requestConfig.path);
                    }
                };
                document.body.addEventListener('htmx:beforeRequest', listener);
            }

            htmx.process(elt);
            setTimeout(() => { htmx.trigger(elt, "click"); }, 0);
        });
    }

    function getConfigRequestAction(elt) {
        return new Promise(resolve => {
            const listener = function(evt) {
                if (evt.detail && evt.detail.ctx && evt.detail.ctx.sourceElement === elt) {
                    evt.preventDefault();
                    document.body.removeEventListener('htmx:config:request', listener);
                    resolve(evt.detail.ctx.request.action);
                }
            };
            document.body.addEventListener('htmx:config:request', listener);

            htmx.process(elt);
            setTimeout(() => { htmx.trigger(elt, "click"); }, 0);
        });
    }

    function makeElt(attrs, options) {
        var opts = options || {};
        var elt = document.createElement(opts.tag || "button");
        elt.setAttribute("data-dynamic-url-test", "true");
        if (!isHtmx4 && opts.omitHxExt !== true) {
            elt.setAttribute("hx-ext", "dynamic-url");
        }
        if (opts.omitTrigger !== true) {
            elt.setAttribute("hx-trigger", "click");
        }
        for (var key in attrs) {
            elt.setAttribute(key, attrs[key]);
        }
        (opts.parent || document.body).appendChild(elt);
        return elt;
    }

    function cleanupTestElements() {
        document.querySelectorAll('[data-dynamic-url-test="true"]').forEach(elt => elt.remove());
    }

    async function captureWarnings(fn) {
        var warnings = [];
        var origWarn = console.warn;
        console.warn = function() {
            warnings.push(Array.prototype.join.call(arguments, ' '));
        };
        try {
            var result = await fn();
            return { result: result, warnings: warnings };
        } finally {
            console.warn = origWarn;
        }
    }

    const mockChatIdAtom = { _val: 111, get() { return this._val; }};
    const mockUserStore = {
        _state: { id: 'test-user', email: 'test@example.com' },
        get() { return this._state; }
    };

    beforeEach(function() {
        htmx.config.dynamicUrlResolver = undefined;
        htmx.config.dynamicUrlAllowWindowFallback = false;
        cleanupTestElements();

        window.mockFallbackId = 888;
        window.mockFallbackSystem = { details: { code: 'alpha' }};
        window.mockFallbackAtom = { _val: 777, get() { return this._val; } };
        window.mockSystem = null;
        window.mockEmpty = undefined;
        window.mockBadAtom = null;
        window.id = undefined;
    });

    afterEach(function() {
        cleanupTestElements();
        delete window.mockFallbackId;
        delete window.mockFallbackSystem;
        delete window.mockFallbackAtom;
        delete window.mockSystem;
        delete window.mockEmpty;
        delete window.mockBadAtom;
        delete window.id;
    });

    after(function() {
        htmx.config.dynamicUrlResolver = initialResolver;
        htmx.config.dynamicUrlAllowWindowFallback = initialFallback;
    });

    describe('Resolver Logic', function() {
        it('should resolve variable using resolver', async function() {
            htmx.config.dynamicUrlResolver = function(varName) {
                if (varName === 'id') return 'resolved123';
                return undefined;
            };
            var elt = makeElt({'hx-get': '/items/{id}'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal('/items/resolved123');
        });

        it('should resolve nested variable using resolver', async function() {
            htmx.config.dynamicUrlResolver = function(varName) {
                if (varName === 'user.id') return mockUserStore.get().id;
                return undefined;
            };
            var elt = makeElt({'hx-get': '/users/{user.id}/details'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal('/users/test-user/details');
        });

        it('should resolve atom using resolver', async function() {
            htmx.config.dynamicUrlResolver = function(varName) {
                if (varName === 'chat') return mockChatIdAtom.get();
                return undefined;
            };
            var elt = makeElt({'hx-get': '/chats/{chat}'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal('/chats/111');
        });

        it('should receive element context in resolver', async function() {
            htmx.config.dynamicUrlResolver = function(varName, elt) {
                if (varName === 'dataId') return elt.getAttribute('data-id');
                return undefined;
            };
            var elt = makeElt({'hx-get': '/data/{dataId}', 'data-id': 'elemSpecific'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal('/data/elemSpecific');
        });

        it('should prioritize resolver over fallback when both enabled', async function() {
            htmx.config.dynamicUrlResolver = function(varName) {
                if (varName === 'id') return 'fromResolver';
                return undefined;
            };
            window.id = 'fromFallback';
            htmx.config.dynamicUrlAllowWindowFallback = true;
            var elt = makeElt({'hx-get': '/items/{id}'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal('/items/fromResolver');
        });
    });

    describe('Window Fallback Logic', function() {
        it('should not use fallback if disabled', async function() {
            var elt = makeElt({'hx-get': '/items/{mockFallbackId}'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal(expectedUnresolved('/items/{mockFallbackId}'));
        });

        it('should use window fallback if enabled and resolver fails', async function() {
            htmx.config.dynamicUrlResolver = function(varName) { return undefined; };
            htmx.config.dynamicUrlAllowWindowFallback = true;
            var elt = makeElt({'hx-get': '/items/{mockFallbackId}'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal('/items/888');
        });

        it('should use nested window fallback if enabled', async function() {
            htmx.config.dynamicUrlAllowWindowFallback = true;
            var elt = makeElt({'hx-get': '/systems/{mockFallbackSystem.details.code}'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal('/systems/alpha');
        });

        it('should use window fallback with .get() pattern if enabled', async function() {
            htmx.config.dynamicUrlAllowWindowFallback = true;
            var elt = makeElt({'hx-get': '/atoms/{mockFallbackAtom}'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal('/atoms/777');
        });

        it('should handle intermediate null/undefined in fallback path', async function() {
            window.mockSystem = { details: null };
            window.mockEmpty = undefined;
            htmx.config.dynamicUrlAllowWindowFallback = true;
            var elt1 = makeElt({'hx-get': '/systems/{mockSystem.details.code}'});
            var elt2 = makeElt({'hx-get': '/empty/{mockEmpty.value}'});

            var path1 = await getDispatchedPath(elt1);
            var path2 = await getDispatchedPath(elt2);

            expect(path1).to.equal(expectedUnresolved('/systems/{mockSystem.details.code}'));
            expect(path2).to.equal(expectedUnresolved('/empty/{mockEmpty.value}'));
        });

        it('should not resolve inherited properties via fallback', async function() {
            htmx.config.dynamicUrlAllowWindowFallback = true;
            var elt = makeElt({'hx-get': '/props/{toString}'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal(expectedUnresolved('/props/{toString}'));
        });

        it('should treat explicit undefined own property on window as unresolved', async function() {
            window.mockEmpty = undefined;
            htmx.config.dynamicUrlAllowWindowFallback = true;
            var elt = makeElt({'hx-get': '/items/{mockEmpty}'});
            var captured = await captureWarnings(() => getDispatchedPath(elt));
            expect(captured.result).to.equal(expectedUnresolved('/items/{mockEmpty}'));
            expect(captured.warnings.some(msg => msg.includes('mockEmpty'))).to.equal(true);
        });

        it('should treat nested explicit undefined property on window as unresolved', async function() {
            window.mockSystem = { details: { code: undefined } };
            htmx.config.dynamicUrlAllowWindowFallback = true;
            var elt = makeElt({'hx-get': '/systems/{mockSystem.details.code}'});
            var captured = await captureWarnings(() => getDispatchedPath(elt));
            expect(captured.result).to.equal(expectedUnresolved('/systems/{mockSystem.details.code}'));
            expect(captured.warnings.some(msg => msg.includes('mockSystem.details.code'))).to.equal(true);
        });

        it('should treat window fallback .get() returning undefined as unresolved', async function() {
            window.mockBadAtom = { get() { return undefined; } };
            htmx.config.dynamicUrlAllowWindowFallback = true;
            var elt = makeElt({'hx-get': '/atoms/{mockBadAtom}'});
            var captured = await captureWarnings(() => getDispatchedPath(elt));
            expect(captured.result).to.equal(expectedUnresolved('/atoms/{mockBadAtom}'));
            expect(captured.warnings.some(msg => msg.includes('mockBadAtom'))).to.equal(true);
        });

        it('should still resolve falsy non-undefined values via window fallback', async function() {
            window.mockFallbackAtom = { get() { return 0; } };
            window.mockSystem = false;
            window.id = '';
            htmx.config.dynamicUrlAllowWindowFallback = true;

            var eltZero = makeElt({'hx-get': '/items/{mockFallbackAtom}'});
            var eltFalse = makeElt({'hx-get': '/flags/{mockSystem}'});
            var eltEmpty = makeElt({'hx-get': '/empty/{id}/list'});

            expect(await getDispatchedPath(eltZero)).to.equal('/items/0');
            expect(await getDispatchedPath(eltFalse)).to.equal('/flags/false');
            expect(await getDispatchedPath(eltEmpty)).to.equal('/empty//list');
        });
    });

    describe('Dot-Segment Path Traversal Guard', function() {
        it('should reject "." from resolver as unresolved and log a warning', async function() {
            htmx.config.dynamicUrlResolver = (varName) => (varName === 'id' ? '.' : undefined);
            var elt = makeElt({'hx-get': '/api/users/{id}/profile'});
            var captured = await captureWarnings(() => getDispatchedPath(elt));
            expect(captured.result).to.equal(expectedUnresolved('/api/users/{id}/profile'));
            expect(captured.result).to.not.equal('/api/users/profile');
            expect(captured.warnings.some(msg => msg.includes('id'))).to.equal(true);
        });

        it('should reject ".." from resolver as unresolved and log a warning', async function() {
            htmx.config.dynamicUrlResolver = (varName) => (varName === 'id' ? '..' : undefined);
            var elt = makeElt({'hx-get': '/api/users/{id}/profile'});
            var captured = await captureWarnings(() => getDispatchedPath(elt));
            expect(captured.result).to.equal(expectedUnresolved('/api/users/{id}/profile'));
            expect(captured.result).to.not.equal('/api/profile');
            expect(captured.warnings.some(msg => msg.includes('id'))).to.equal(true);
        });

        it('should reject "." and ".." from window fallback and .get() as unresolved', async function() {
            window.mockFallbackId = '..';
            window.mockFallbackAtom = { get() { return '.'; } };
            htmx.config.dynamicUrlAllowWindowFallback = true;

            var eltDotDot = makeElt({'hx-get': '/api/users/{mockFallbackId}/profile'});
            var eltDot = makeElt({'hx-get': '/api/users/{mockFallbackAtom}/profile'});

            var capturedDotDot = await captureWarnings(() => getDispatchedPath(eltDotDot));
            var capturedDot = await captureWarnings(() => getDispatchedPath(eltDot));

            expect(capturedDotDot.result).to.equal(expectedUnresolved('/api/users/{mockFallbackId}/profile'));
            expect(capturedDotDot.warnings.some(msg => msg.includes('mockFallbackId'))).to.equal(true);
            expect(capturedDot.result).to.equal(expectedUnresolved('/api/users/{mockFallbackAtom}/profile'));
            expect(capturedDot.warnings.some(msg => msg.includes('mockFallbackAtom'))).to.equal(true);
        });

        it('should not fall back to window when resolver returns a dot-segment', async function() {
            htmx.config.dynamicUrlResolver = (varName) => (varName === 'id' ? '..' : undefined);
            window.id = 'safe-fallback';
            htmx.config.dynamicUrlAllowWindowFallback = true;

            var elt = makeElt({'hx-get': '/api/users/{id}/profile'});
            var captured = await captureWarnings(() => getDispatchedPath(elt));
            expect(captured.result).to.equal(expectedUnresolved('/api/users/{id}/profile'));
            expect(captured.warnings.some(msg => msg.includes('id'))).to.equal(true);
        });

        it('should still allow non-dot-segment values containing dots', async function() {
            var values = {
                ver: 'v1.2',
                triple: '...',
                hidden: '.hidden',
                slash: '../admin'
            };
            htmx.config.dynamicUrlResolver = (varName) => values[varName];

            expect(await getDispatchedPath(makeElt({'hx-get': '/files/{ver}/info'}))).to.equal('/files/v1.2/info');
            expect(await getDispatchedPath(makeElt({'hx-get': '/files/{triple}/info'}))).to.equal('/files/.../info');
            expect(await getDispatchedPath(makeElt({'hx-get': '/files/{hidden}/info'}))).to.equal('/files/.hidden/info');
            expect(await getDispatchedPath(makeElt({'hx-get': '/files/{slash}/info'}))).to.equal('/files/..%2Fadmin/info');
        });

        it('should resolve valid placeholders while keeping dot-segment placeholders unchanged', async function() {
            htmx.config.dynamicUrlResolver = (varName) => {
                if (varName === 'userId') return 'u1';
                if (varName === 'fileId') return '..';
                return undefined;
            };
            var elt = makeElt({'hx-get': '/api/users/{userId}/files/{fileId}/download'});
            var captured = await captureWarnings(() => getDispatchedPath(elt));
            expect(captured.result).to.equal(expectedUnresolved('/api/users/u1/files/{fileId}/download'));
            expect(captured.warnings.some(msg => msg.includes('fileId'))).to.equal(true);
        });
    });

    describe('General Behavior & Edge Cases', function() {
        it('should URL encode resolved values', async function() {
            htmx.config.dynamicUrlResolver = function(varName) {
                if (varName === 'path') return 'a/b c';
                return undefined;
            };
            var elt = makeElt({'hx-get': '/data/{path}/info'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal('/data/a%2Fb%20c/info');
        });

        it('should handle multiple variables', async function() {
            htmx.config.dynamicUrlResolver = function(varName) {
                if (varName === 'userId') return 'u1';
                if (varName === 'orderId') return 'ord5';
                return undefined;
            };
            var elt = makeElt({'hx-get': '/users/{userId}/orders/{orderId}'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal('/users/u1/orders/ord5');
        });

        it('should do nothing if no placeholders', async function() {
            var elt = makeElt({'hx-get': '/static/path'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal('/static/path');
        });

        it('should resolve value 0 correctly', async function() {
            htmx.config.dynamicUrlResolver = (varName) => (varName === 'zero' ? 0 : undefined);
            var elt = makeElt({'hx-get': '/items/{zero}'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal('/items/0');
        });

        it('should resolve value false correctly', async function() {
            htmx.config.dynamicUrlResolver = (varName) => (varName === 'flag' ? false : undefined);
            var elt = makeElt({'hx-get': '/flags/{flag}'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal('/flags/false');
        });

        it('should resolve empty string value correctly', async function() {
            htmx.config.dynamicUrlResolver = (varName) => (varName === 'empty' ? '' : undefined);
            var elt = makeElt({'hx-get': '/items/{empty}/list'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal('/items//list');
        });

        it('should resolve placeholders on POST requests', async function() {
            htmx.config.dynamicUrlResolver = (varName) => (varName === 'itemId' ? 'abc-42' : undefined);
            var elt = makeElt({'hx-post': '/items/{itemId}'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal('/items/abc-42');
        });

        it('should preserve existing query string parameters', async function() {
            htmx.config.dynamicUrlResolver = (varName) => (varName === 'id' ? '42' : undefined);
            var elt = makeElt({'hx-get': '/items/{id}?sort=asc&limit=10'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal('/items/42?sort=asc&limit=10');
        });

        it('should partially resolve mixed known and unknown placeholders on POST', async function() {
            htmx.config.dynamicUrlResolver = (varName) => (varName === 'userId' ? 'u1' : undefined);
            var elt = makeElt({'hx-post': '/users/{userId}/items/{missing}'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal('/users/u1/items/{missing}');
        });

        it('should resolve placeholders with data-hx- prefixed attributes', async function() {
            htmx.config.dynamicUrlResolver = (varName) => (varName === 'id' ? 'prefixed-1' : undefined);
            var elt = makeElt({'data-hx-get': '/prefixed/{id}'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal('/prefixed/prefixed-1');
        });
    });

    describe('Error Handling & Resolution Failure', function() {
        it('should leave placeholder if resolver and fallback fail', async function() {
            htmx.config.dynamicUrlAllowWindowFallback = true;
            var elt = makeElt({'hx-get': '/data/{nonExistentVar}'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal(expectedUnresolved('/data/{nonExistentVar}'));
        });

        it('should handle resolver errors gracefully', async function() {
            htmx.config.dynamicUrlResolver = function(varName) {
                if (varName === 'bad') throw new Error("Resolver boom!");
                return undefined;
            };
            var elt = makeElt({'hx-get': '/error/{bad}'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal(expectedUnresolved('/error/{bad}'));
        });

        it('should handle fallback errors gracefully (e.g., .get() throws)', async function() {
            window.mockBadAtom = { get() { throw new Error("Fallback getter boom!"); } };
            htmx.config.dynamicUrlAllowWindowFallback = true;
            var elt = makeElt({'hx-get': '/atoms/{mockBadAtom}'});
            var path = await getDispatchedPath(elt);
            expect(path).to.equal(expectedUnresolved('/atoms/{mockBadAtom}'));
        });
    });

    if (isHtmx4) {
        describe('HTMX 4 Specific Behavior', function() {
            it('should work globally without hx-ext attribute', async function() {
                htmx.config.dynamicUrlResolver = (varName) => (varName === 'id' ? 'global-4' : undefined);
                var elt = makeElt({'hx-get': '/items/{id}'});
                expect(elt.hasAttribute('hx-ext')).to.equal(false);
                var path = await getDispatchedPath(elt);
                expect(path).to.equal('/items/global-4');
            });

            it('should remain compatible when legacy hx-ext="dynamic-url" is present', async function() {
                htmx.config.dynamicUrlResolver = (varName) => (varName === 'id' ? 'legacy-attr' : undefined);
                var elt = makeElt({'hx-ext': 'dynamic-url', 'hx-get': '/items/{id}'});
                var path = await getDispatchedPath(elt);
                expect(path).to.equal('/items/legacy-attr');
            });

            it('should leave unresolved placeholder untouched during htmx:config:request', async function() {
                var elt = makeElt({'hx-get': '/items/{unresolvedVar}'});
                var configAction = await getConfigRequestAction(elt);
                expect(configAction).to.equal('/items/{unresolvedVar}');
            });

            it('should leave dot-segment placeholder untouched during htmx:config:request and hx-action POST', async function() {
                htmx.config.dynamicUrlResolver = (varName) => (varName === 'id' ? '..' : undefined);
                var eltGet = makeElt({'hx-get': '/api/users/{id}/profile'});
                var configAction = await getConfigRequestAction(eltGet);
                expect(configAction).to.equal('/api/users/{id}/profile');

                var eltPost = makeElt({'hx-action': '/api/users/{id}/profile', 'hx-method': 'POST'});
                var postAction = await getDispatchedPath(eltPost);
                expect(postAction).to.equal('/api/users/{id}/profile');
            });

            it('should resolve placeholders with hx-action and hx-method', async function() {
                htmx.config.dynamicUrlResolver = (varName) => (varName === 'id' ? 'act-99' : undefined);
                var elt = makeElt({'hx-action': '/resources/{id}', 'hx-method': 'PATCH'});
                var path = await getDispatchedPath(elt);
                expect(path).to.equal('/resources/act-99');
            });

            it('should resolve placeholders across PUT, PATCH, DELETE, and QUERY verbs', async function() {
                htmx.config.dynamicUrlResolver = (varName) => (varName === 'id' ? 'v4' : undefined);
                var verbs = ['hx-put', 'hx-patch', 'hx-delete', 'hx-query'];
                for (const verb of verbs) {
                    var attrs = {};
                    attrs[verb] = '/verbs/' + verb + '/{id}';
                    var elt = makeElt(attrs);
                    var path = await getDispatchedPath(elt);
                    expect(path).to.equal('/verbs/' + verb + '/v4');
                }
            });

            it('should pass resolved URL to ctx.fetch and complete DOM swap', async function() {
                htmx.config.dynamicUrlResolver = (varName) => (varName === 'userId' ? 'u-402' : undefined);
                var target = document.createElement('div');
                target.id = 'htmx4-fetch-target';
                target.setAttribute('data-dynamic-url-test', 'true');
                document.body.appendChild(target);

                var elt = makeElt({
                    'hx-get': '/api/users/{userId}',
                    'hx-target': '#htmx4-fetch-target'
                });

                var fetchedUrl = null;
                await new Promise((resolve, reject) => {
                    const beforeListener = function(evt) {
                        if (evt.detail.ctx.sourceElement === elt) {
                            document.body.removeEventListener('htmx:before:request', beforeListener);
                            evt.detail.ctx.fetch = async (url) => {
                                fetchedUrl = url;
                                return new Response('<span>Loaded u-402</span>', {
                                    status: 200,
                                    headers: { 'Content-Type': 'text/html' }
                                });
                            };
                        }
                    };
                    const afterSwapListener = function(evt) {
                        document.body.removeEventListener('htmx:after:swap', afterSwapListener);
                        resolve();
                    };
                    document.body.addEventListener('htmx:before:request', beforeListener);
                    document.body.addEventListener('htmx:after:swap', afterSwapListener);

                    htmx.process(elt);
                    setTimeout(() => { htmx.trigger(elt, 'click'); }, 0);
                });

                expect(fetchedUrl).to.equal('/api/users/u-402');
                expect(target.innerHTML).to.equal('<span>Loaded u-402</span>');
            });

            it('should resolve placeholders in programmatic htmx.ajax() requests', async function() {
                htmx.config.dynamicUrlResolver = (varName) => (varName === 'id' ? 'ajax-7' : undefined);
                var target = document.createElement('div');
                target.setAttribute('data-dynamic-url-test', 'true');
                document.body.appendChild(target);

                var interceptedUrl = null;
                const listener = function(evt) {
                    if (evt.detail.ctx.target === target) {
                        evt.preventDefault();
                        document.body.removeEventListener('htmx:before:request', listener);
                        interceptedUrl = evt.detail.ctx.request.action;
                    }
                };
                document.body.addEventListener('htmx:before:request', listener);

                await htmx.ajax('GET', '/ajax/items/{id}', { target: target });
                expect(interceptedUrl).to.equal('/ajax/items/ajax-7');
            });

            it('should combine resolved path placeholders with hx-vals query params', async function() {
                htmx.config.dynamicUrlResolver = (varName) => (varName === 'id' ? 'p1' : undefined);
                var elt = makeElt({
                    'hx-get': '/projects/{id}',
                    'hx-vals': '{"tab": "overview"}'
                });
                var path = await getDispatchedPath(elt);
                expect(path).to.equal('/projects/p1?tab=overview');
            });

            it('should work with htmx 4 explicit attribute inheritance (:inherited)', async function() {
                htmx.config.dynamicUrlResolver = (varName) => (varName === 'id' ? 'inh-1' : undefined);
                var container = document.createElement('div');
                container.setAttribute('data-dynamic-url-test', 'true');
                container.setAttribute('hx-target:inherited', '#inh-target');
                document.body.appendChild(container);

                var target = document.createElement('div');
                target.id = 'inh-target';
                target.setAttribute('data-dynamic-url-test', 'true');
                document.body.appendChild(target);

                var elt = makeElt({'hx-get': '/inherited/{id}'}, { parent: container });
                var capturedTarget = null;
                var capturedAction = null;

                await new Promise(resolve => {
                    const listener = function(evt) {
                        if (evt.detail.ctx.sourceElement === elt) {
                            evt.preventDefault();
                            document.body.removeEventListener('htmx:before:request', listener);
                            capturedTarget = evt.detail.ctx.target;
                            capturedAction = evt.detail.ctx.request.action;
                            resolve();
                        }
                    };
                    document.body.addEventListener('htmx:before:request', listener);
                    htmx.process(container);
                    setTimeout(() => { htmx.trigger(elt, 'click'); }, 0);
                });

                expect(capturedTarget).to.equal(target);
                expect(capturedAction).to.equal('/inherited/inh-1');
            });

            it('should preserve URL anchor fragment while resolving path placeholders', async function() {
                htmx.config.dynamicUrlResolver = (varName) => (varName === 'id' ? 'doc-5' : undefined);
                var elt = makeElt({'hx-get': '/docs/{id}#section-2'});
                var captured = await new Promise(resolve => {
                    const listener = function(evt) {
                        if (evt.detail.ctx.sourceElement === elt) {
                            evt.preventDefault();
                            document.body.removeEventListener('htmx:before:request', listener);
                            resolve({
                                action: evt.detail.ctx.request.action,
                                anchor: evt.detail.ctx.request.anchor
                            });
                        }
                    };
                    document.body.addEventListener('htmx:before:request', listener);
                    htmx.process(elt);
                    setTimeout(() => { htmx.trigger(elt, 'click'); }, 0);
                });

                expect(captured.action).to.equal('/docs/doc-5');
                expect(captured.anchor).to.equal('section-2');
            });

            it('should skip js: and javascript: actions without invoking resolver', async function() {
                var resolverCalls = 0;
                htmx.config.dynamicUrlResolver = () => {
                    resolverCalls++;
                    return 'SHOULD_NOT_REPLACE';
                };

                var eltJs = makeElt({'hx-action': 'js:window.__htmx4JsTest = {ok: true}'});
                var actionJs = await getConfigRequestAction(eltJs);
                expect(actionJs).to.equal('js:window.__htmx4JsTest = {ok: true}');

                var eltJavascript = makeElt({'hx-action': 'javascript:window.__htmx4JsTest = {ok: 2}'});
                var actionJavascript = await getConfigRequestAction(eltJavascript);
                expect(actionJavascript).to.equal('javascript:window.__htmx4JsTest = {ok: 2}');

                expect(resolverCalls).to.equal(0);
            });

            it('should skip DIALOG method requests without invoking resolver', async function() {
                var resolverCalls = 0;
                htmx.config.dynamicUrlResolver = () => {
                    resolverCalls++;
                    return 'SHOULD_NOT_REPLACE';
                };

                var elt = makeElt({'hx-action': '/dialog/{id}', 'hx-method': 'DIALOG'});
                var action = await getConfigRequestAction(elt);
                expect(action).to.equal('/dialog/{id}');
                expect(resolverCalls).to.equal(0);
            });

            it('should resolve placeholders in cross-origin URLs', async function() {
                htmx.config.dynamicUrlResolver = (varName) => (varName === 'id' ? 'ext-42' : undefined);
                var elt = makeElt({'hx-get': 'https://api.example.com/items/{id}'});
                var path = await getDispatchedPath(elt);
                expect(path).to.equal('https://api.example.com/items/ext-42');
            });

            it('should push resolved URL into history with hx-push-url="true"', async function() {
                htmx.config.dynamicUrlResolver = (varName) => (varName === 'userId' ? 'u-hist' : undefined);
                var target = document.createElement('div');
                target.id = 'htmx4-history-target';
                target.setAttribute('data-dynamic-url-test', 'true');
                document.body.appendChild(target);

                var elt = makeElt({
                    'hx-get': '/users/{userId}',
                    'hx-target': '#htmx4-history-target',
                    'hx-push-url': 'true'
                });

                var historyPath = null;
                await new Promise(resolve => {
                    const beforeReq = function(evt) {
                        if (evt.detail.ctx.sourceElement === elt) {
                            document.body.removeEventListener('htmx:before:request', beforeReq);
                            evt.detail.ctx.fetch = async () => new Response('<p>ok</p>', {
                                status: 200,
                                headers: { 'Content-Type': 'text/html' }
                            });
                        }
                    };
                    const beforeHistory = function(evt) {
                        evt.preventDefault();
                        document.removeEventListener('htmx:before:history:update', beforeHistory);
                        historyPath = evt.detail.history.path;
                        resolve();
                    };
                    document.body.addEventListener('htmx:before:request', beforeReq);
                    document.addEventListener('htmx:before:history:update', beforeHistory);

                    htmx.process(elt);
                    setTimeout(() => { htmx.trigger(elt, 'click'); }, 0);
                });

                expect(historyPath).to.equal('/users/u-hist');
            });

            it('should not process elements inside hx-ignore', async function() {
                var resolverCalls = 0;
                htmx.config.dynamicUrlResolver = () => {
                    resolverCalls++;
                    return 'ignored';
                };

                var wrapper = document.createElement('div');
                wrapper.setAttribute('data-dynamic-url-test', 'true');
                wrapper.setAttribute('hx-ignore', '');
                document.body.appendChild(wrapper);

                var elt = makeElt({'hx-get': '/ignored/{id}'}, { parent: wrapper });
                htmx.process(wrapper);
                htmx.trigger(elt, 'click');

                await new Promise(resolve => setTimeout(resolve, 30));
                expect(resolverCalls).to.equal(0);
            });
        });
    }
});
