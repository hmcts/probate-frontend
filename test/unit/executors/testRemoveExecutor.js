'use strict';

const initSteps = require('app/core/initSteps');
const {expect} = require('chai');
const content = require('../../../app/resources/en/translation/executors/removeexecutor.json');
const removePath = '/executor-names/remove/';
const steps = initSteps([`${__dirname}/../../../app/steps/action/`, `${__dirname}/../../../app/steps/ui`]);
const RemoveExecutor = steps.RemoveExecutor;

describe('RemoveExecutor', () => {
    describe('getContextData', () => {
        it('should include selected executor name without changing the list', () => {
            const req = {
                method: 'GET',
                params: ['2'],
                session: {
                    removeExecutorListContext: {caseId: 12345, removeExecutorListRef: 'source-ref'},
                    form: {
                        ccdCase: {id: 12345},
                        executors: {
                            list: [
                                {fullName: 'Applicant Name', isApplicant: true},
                                {fullName: 'Executor One'},
                                {fullName: 'Executor Two'}
                            ]
                        }
                    }
                },
                query: {source: 'source-ref'},
                body: {}
            };

            const ctx = RemoveExecutor.getContextData(req);

            expect(ctx.executorFullName).to.equal('Executor Two');
            expect(ctx.validatedIndex).to.equal(2);
            expect(ctx.removeExecutorSelectionKey).to.be.a('string').and.to.not.equal('');
            expect(ctx.list).to.deep.equal([
                {fullName: 'Applicant Name', isApplicant: true},
                {fullName: 'Executor One'},
                {fullName: 'Executor Two'}
            ]);
            expect(req.session.removeExecutorConfirmation).to.deep.equal({
                selectionKey: ctx.removeExecutorSelectionKey,
                index: 2,
                executorFullName: 'Executor Two',
                caseId: 12345,
                source: 'source-ref'
            });
        });

        it('should generate different confirmation keys for consecutive GET requests', () => {
            const req = {
                method: 'GET',
                params: ['1'],
                session: {
                    removeExecutorListContext: {caseId: 12345, removeExecutorListRef: 'source-ref'},
                    form: {
                        ccdCase: {id: 12345},
                        executors: {
                            list: [
                                {fullName: 'Applicant Name', isApplicant: true},
                                {fullName: 'Executor One'}
                            ]
                        }
                    }
                },
                query: {source: 'source-ref'},
                body: {}
            };

            const firstCtx = RemoveExecutor.getContextData(req);
            const secondCtx = RemoveExecutor.getContextData(req);
            expect(firstCtx.removeExecutorSelectionKey).to.not.equal(secondCtx.removeExecutorSelectionKey);
        });

        it('should remove stale removeExecutor answer when post body has no removeExecutor', () => {
            const req = {
                method: 'POST',
                params: ['1'],
                session: {
                    removeExecutorListContext: {caseId: 12345, removeExecutorListRef: 'source-ref'},
                    form: {
                        ccdCase: {id: 12345},
                        executors: {
                            removeExecutor: 'optionYes',
                            list: [
                                {fullName: 'Applicant Name', isApplicant: true},
                                {fullName: 'Executor One'}
                            ]
                        }
                    }
                },
                query: {source: 'source-ref'},
                body: {
                    removeExecutorSelectionKey: 'some-key'
                }
            };

            const ctx = RemoveExecutor.getContextData(req);
            expect(ctx.removeExecutor).to.equal(undefined);
        });
    });

    describe('validate', () => {
        it('should return required error when confirmation answer is missing', () => {
            const ctx = {
                list: [{fullName: 'Applicant Name', isApplicant: true}, {fullName: 'Executor One'}],
                validatedIndex: 1,
                hasValidSelection: true
            };
            const [isValid, errors] = RemoveExecutor.validate(ctx, {}, 'en');

            expect(isValid).to.equal(false);
            expect(errors).to.deep.equal([{
                field: 'removeExecutor',
                href: '#removeExecutor',
                msg: content.errors.removeExecutor.required
            }]);
        });

        it('should return invalid error when confirmation answer has unexpected value', () => {
            const ctx = {
                list: [{fullName: 'Applicant Name', isApplicant: true}, {fullName: 'Executor One'}],
                validatedIndex: 1,
                hasValidSelection: true,
                removeExecutor: 'abc'
            };
            const [isValid, errors] = RemoveExecutor.validate(ctx, {}, 'en');

            expect(isValid).to.equal(false);
            expect(errors).to.deep.equal([{
                field: 'removeExecutor',
                href: '#removeExecutor',
                msg: content.errors.removeExecutor.invalid
            }]);
        });
        it('should return invalidExecutor error when submitted selection is stale', () => {
            const ctx = {
                list: [{fullName: 'Applicant Name', isApplicant: true}, {fullName: 'Executor One'}],
                validatedIndex: 1,
                hasValidSelection: false,
                removeExecutor: 'optionYes'
            };
            const [isValid, errors] = RemoveExecutor.validate(ctx, {}, 'en');

            expect(isValid).to.equal(false);
            expect(errors).to.deep.equal([{
                field: 'removeExecutor',
                href: '#removeExecutor',
                msg: content.errors.removeExecutor.invalidExecutor
            }]);
        });

        it('should reject valid token when case id has changed', () => {
            const activeConfirmation = {
                selectionKey: 'uuid-token',
                index: 1,
                executorFullName: 'Executor One',
                caseId: 111
            };
            const ctx = {
                ccdCase: {id: 222},
                list: [{fullName: 'Applicant Name', isApplicant: true}, {fullName: 'Executor One'}],
                validatedIndex: 1,
                removeExecutor: 'optionYes'
            };
            expect(RemoveExecutor.hasValidSelection(activeConfirmation, 'uuid-token', ctx)).to.equal(false);
        });
    });

    describe('handlePost', () => {
        it('should remove only selected executor and update count when answer is Yes', () => {
            const originalList = [
                {fullName: 'Applicant Name', isApplicant: true},
                {fullName: 'Executor One'},
                {fullName: 'Executor Two'}
            ];
            let ctx = {
                list: originalList,
                validatedIndex: 2,
                removeExecutor: 'optionYes'
            };
            let errors = [];
            [ctx, errors] = RemoveExecutor.handlePost(ctx, errors, {}, {});

            expect(ctx.list).to.deep.equal([
                {fullName: 'Applicant Name', isApplicant: true},
                {fullName: 'Executor One'}
            ]);
            expect(ctx.executorsNumber).to.equal(2);
            expect(originalList).to.deep.equal([
                {fullName: 'Applicant Name', isApplicant: true},
                {fullName: 'Executor One'},
                {fullName: 'Executor Two'}
            ]);
        });

        it('should not change executor data when answer is No', () => {
            const originalList = [
                {fullName: 'Applicant Name', isApplicant: true},
                {fullName: 'Executor One'},
                {fullName: 'Executor Two', email: 'two@example.com'}
            ];
            let ctx = {
                list: JSON.parse(JSON.stringify(originalList)),
                validatedIndex: 2,
                removeExecutor: 'optionNo'
            };
            let errors = [];
            [ctx, errors] = RemoveExecutor.handlePost(ctx, errors, {}, {});

            expect(ctx.list).to.deep.equal(originalList);
            expect(ctx.executorsNumber).to.equal(3);
        });
    });

    describe('index safety', () => {
        it('should redirect invalid GET to executors named and keep list unchanged', () => {
            const req = {
                method: 'GET',
                params: ['1wrong'],
                session: {
                    removeExecutorListContext: {caseId: 12345, removeExecutorListRef: 'source-ref'},
                    form: {
                        ccdCase: {id: 12345},
                        executors: {
                            list: [
                                {fullName: 'Applicant Name', isApplicant: true},
                                {fullName: 'Executor One'},
                                {fullName: 'Executor Two'}
                            ]
                        }
                    }
                },
                query: {source: 'source-ref'},
                body: {}
            };
            const ctx = RemoveExecutor.getContextData(req);
            expect(ctx.redirect).to.equal('/executors-named');
            expect(ctx.list).to.deep.equal([
                {fullName: 'Applicant Name', isApplicant: true},
                {fullName: 'Executor One'},
                {fullName: 'Executor Two'}
            ]);
        });

        it('should redirect GET when list source reference is missing or stale', () => {
            const req = {
                method: 'GET',
                params: ['1'],
                session: {
                    removeExecutorListContext: {caseId: 12345, removeExecutorListRef: 'source-ref'},
                    form: {
                        ccdCase: {id: 12345},
                        executors: {
                            list: [
                                {fullName: 'Applicant Name', isApplicant: true},
                                {fullName: 'Executor One'}
                            ]
                        }
                    }
                },
                query: {source: 'stale-ref'},
                body: {}
            };
            const ctx = RemoveExecutor.getContextData(req);
            expect(ctx.redirect).to.equal('/executors-named');
        });

        it('should allow language-switch GET without source after valid confirmation is created', () => {
            const req = {
                method: 'GET',
                params: ['1'],
                session: {
                    removeExecutorListContext: {caseId: 12345, removeExecutorListRef: 'source-ref'},
                    form: {
                        ccdCase: {id: 12345},
                        executors: {
                            list: [
                                {fullName: 'Applicant Name', isApplicant: true},
                                {fullName: 'Executor One'}
                            ]
                        }
                    }
                },
                query: {source: 'source-ref'},
                body: {}
            };

            const firstCtx = RemoveExecutor.getContextData(req);
            expect(firstCtx.redirect).to.equal(undefined);
            req.query = {lng: 'cy'};
            const secondCtx = RemoveExecutor.getContextData(req);
            expect(secondCtx.redirect).to.equal(undefined);
            expect(secondCtx.executorFullName).to.equal('Executor One');
            expect(secondCtx.removeExecutorSelectionKey).to.be.a('string').and.to.not.equal('');
        });

        it('should reject main applicant index and not remove anyone', () => {
            const ctx = {
                list: [
                    {fullName: 'Applicant Name', isApplicant: true},
                    {fullName: 'Executor One'}
                ],
                validatedIndex: 0,
                removeExecutor: 'optionYes'
            };

            const [isValid, errors] = RemoveExecutor.validate(ctx, {}, 'en');
            expect(isValid).to.equal(false);
            expect(errors).to.deep.equal([{
                field: 'removeExecutor',
                href: '#removeExecutor',
                msg: content.errors.removeExecutor.invalidExecutor
            }]);
        });

        it('should reject invalid index and not remove anyone', () => {
            const ctx = {
                list: [
                    {fullName: 'Applicant Name', isApplicant: true},
                    {fullName: 'Executor One'}
                ],
                validatedIndex: 5,
                removeExecutor: 'optionYes'
            };

            const [isValid, errors] = RemoveExecutor.validate(ctx, {}, 'en');
            expect(isValid).to.equal(false);
            expect(errors).to.deep.equal([{
                field: 'removeExecutor',
                href: '#removeExecutor',
                msg: content.errors.removeExecutor.invalidExecutor
            }]);
        });

        ['1wrong', '1.5', '-1', '0', '3'].forEach(index => {
            it(`should reject malformed/out-of-range index "${index}"`, () => {
                const ctx = {
                    list: [
                        {fullName: 'Applicant Name', isApplicant: true},
                        {fullName: 'Executor One'},
                        {fullName: 'Executor Two'}
                    ],
                    validatedIndex: Number(index),
                    removeExecutor: 'optionYes',
                    hasValidSelection: true
                };
                const [isValid, errors] = RemoveExecutor.validate({
                    ...ctx
                }, {}, 'en');
                expect(isValid).to.equal(false);
                expect(errors[0].msg).to.equal(content.errors.removeExecutor.invalidExecutor);
            });
        });

        it('should handle missing executor list safely', () => {
            const ctx = {
                list: undefined,
                validatedIndex: 1,
                hasValidSelection: true,
                removeExecutor: 'optionYes'
            };
            const [isValid] = RemoveExecutor.validate(ctx, {}, 'en');
            expect(isValid).to.equal(false);
        });

        it('should handle empty executor list safely', () => {
            const ctx = {
                list: [],
                validatedIndex: 1,
                hasValidSelection: true,
                removeExecutor: 'optionYes'
            };
            const [isValid] = RemoveExecutor.validate(ctx, {}, 'en');
            expect(isValid).to.equal(false);
        });
    });

    describe('getUrl', () => {
        it('should return route with supplied index', () => {
            const index = 2;
            const url = RemoveExecutor.constructor.getUrl(index);
            expect(url).to.equal(removePath + index);
        });
    });
});
