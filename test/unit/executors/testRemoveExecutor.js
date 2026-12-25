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
                params: [2],
                session: {
                    form: {
                        executors: {
                            list: [
                                {fullName: 'Applicant Name', isApplicant: true},
                                {fullName: 'Executor One'},
                                {fullName: 'Executor Two'}
                            ]
                        }
                    }
                },
                body: {}
            };

            const ctx = RemoveExecutor.getContextData(req);

            expect(ctx.executorFullName).to.equal('Executor Two');
            expect(ctx.list).to.deep.equal([
                {fullName: 'Applicant Name', isApplicant: true},
                {fullName: 'Executor One'},
                {fullName: 'Executor Two'}
            ]);
        });

        it('should remove stale removeExecutor answer when post body has no removeExecutor', () => {
            const req = {
                method: 'POST',
                params: [1],
                session: {
                    form: {
                        executors: {
                            removeExecutor: 'optionYes',
                            list: [
                                {fullName: 'Applicant Name', isApplicant: true},
                                {fullName: 'Executor One'}
                            ]
                        }
                    }
                },
                body: {}
            };

            const ctx = RemoveExecutor.getContextData(req);
            expect(ctx.removeExecutor).to.equal(undefined);
        });
    });

    describe('validate', () => {
        it('should return required error when confirmation answer is missing', () => {
            const ctx = {
                list: [{fullName: 'Applicant Name', isApplicant: true}, {fullName: 'Executor One'}],
                index: 1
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
                index: 1,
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
    });

    describe('handlePost', () => {
        it('should remove only selected executor and update count when answer is Yes', () => {
            let ctx = {
                list: [
                    {fullName: 'Applicant Name', isApplicant: true},
                    {fullName: 'Executor One'},
                    {fullName: 'Executor Two'}
                ],
                index: 2,
                removeExecutor: 'optionYes'
            };
            let errors = [];
            [ctx, errors] = RemoveExecutor.handlePost(ctx, errors);

            expect(ctx.list).to.deep.equal([
                {fullName: 'Applicant Name', isApplicant: true},
                {fullName: 'Executor One'}
            ]);
            expect(ctx.executorsNumber).to.equal(2);
        });

        it('should not change executor data when answer is No', () => {
            const originalList = [
                {fullName: 'Applicant Name', isApplicant: true},
                {fullName: 'Executor One'},
                {fullName: 'Executor Two', email: 'two@example.com'}
            ];
            let ctx = {
                list: JSON.parse(JSON.stringify(originalList)),
                index: 2,
                removeExecutor: 'optionNo'
            };
            let errors = [];
            [ctx, errors] = RemoveExecutor.handlePost(ctx, errors);

            expect(ctx.list).to.deep.equal(originalList);
            expect(ctx.executorsNumber).to.equal(3);
        });
    });

    describe('index safety', () => {
        it('should reject main applicant index and not remove anyone', () => {
            const ctx = {
                list: [
                    {fullName: 'Applicant Name', isApplicant: true},
                    {fullName: 'Executor One'}
                ],
                index: 0,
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
                index: 5,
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
    });

    describe('getUrl', () => {
        it('should return route with supplied index', () => {
            const index = 2;
            const url = RemoveExecutor.constructor.getUrl(index);
            expect(url).to.equal(removePath + index);
        });
    });
});
