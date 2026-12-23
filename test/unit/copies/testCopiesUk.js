'use strict';

const initSteps = require('app/core/initSteps');
const expect = require('chai').expect;
const steps = initSteps([`${__dirname}/../../../app/steps/action/`, `${__dirname}/../../../app/steps/ui`]);
const CopiesUk = steps.CopiesUk;
const coreContextMockData = require('../../data/core-context-mock-data.json');

describe('CopiesUk', () => {
    describe('getUrl()', () => {
        it('should return the correct url', (done) => {
            const url = CopiesUk.constructor.getUrl();
            expect(url).to.equal('/copies-uk');
            done();
        });
    });

    describe('getContextData()', () => {
        it('should return the ctx with a valid number of uk copies', (done) => {
            const req = {
                sessionID: 'dummy_sessionId',
                session: {
                    language: 'en',
                    form: {
                        caseType: 'gop',
                        ccdCase: {
                            id: 1234567890123456,
                            state: 'Pending'
                        }
                    },
                    caseType: 'gop'
                },
                body: {
                    uk: '3'
                }
            };
            const ctx = CopiesUk.getContextData(req);
            expect(ctx).to.deep.equal({
                ...coreContextMockData,
                uk: 3,
                hasAssetsOutside: false,
                missingAssetsOutside: true,
                sessionID: 'dummy_sessionId'
            });
            done();
        });

        it('should use the canonical answer when both answer fields are present', () => {
            const req = {
                session: {
                    language: 'en',
                    form: {
                        iht: {assetsOutside: 'optionYes'},
                        assets: {assetsoverseas: 'optionNo'}
                    }
                },
                body: {}
            };

            const ctx = CopiesUk.getContextData(req);

            expect(ctx.hasAssetsOutside).to.equal(true);
            expect(ctx.missingAssetsOutside).to.equal(false);
        });
    });

    describe('handleGet()', () => {
        it('should return true when the ft_probate-fee-increase_2026 toggle is set', (done) => {
            const ctxToTest = {};
            const formdata = {};
            const featureToggles = {
                ft_probate_fee_increase_2026: true
            };
            const [ctx] = CopiesUk.handleGet(ctxToTest, formdata, featureToggles);
            expect(ctx.copiesUKFee).to.equal('2.00');
            done();
        });

        it('should return true when the ft_probate-fee-increase_2026 toggle is false', (done) => {
            const ctxToTest = {};
            const formdata = {};
            const featureToggles = {
                ft_probate_fee_increase_2026: false
            };
            const [ctx] = CopiesUk.handleGet(ctxToTest, formdata, featureToggles);
            expect(ctx.copiesUKFee).to.equal('16.00');
            done();
        });

        it('should return false when the ft_probate-fee-increase_2026 toggle is not set', (done) => {
            const ctxToTest = {};
            const formdata = {};
            const featureToggles = {};
            const [ctx] = CopiesUk.handleGet(ctxToTest, formdata, featureToggles);
            expect(ctx.copiesUKFee).to.equal('16.00');
            done();
        });
    });

    describe('handlePost()', () => {
        let ctx;
        let errors;

        it('should return the ctx with the number of uk copies if present', (done) => {
            ctx = {
                uk: '3'
            };
            errors = [];
            [ctx, errors] = CopiesUk.handlePost(ctx, errors);
            expect(ctx).to.deep.equal({
                uk: '3'
            });
            done();
        });

        it('should return the ctx with 0 uk copies if not present', (done) => {
            ctx = {};
            errors = [];
            [ctx, errors] = CopiesUk.handlePost(ctx, errors);
            expect(ctx).to.deep.equal({
                uk: 0
            });
            done();
        });
    });

    describe('isComplete()', () => {
        it('should return the completion status correctly', (done) => {
            const ctx = {
                uk: 3
            };
            const complete = CopiesUk.isComplete(ctx);
            expect(complete).to.deep.equal([true, 'inProgress']);
            done();
        });
    });

    describe('action()', () => {
        it('test applicant, deceased and executors addresses are removed from formdata', () => {
            let formdata = {
                applicant: {
                    addresses: [
                        'Address1',
                        'Address2'
                    ]
                },
                deceased: {
                    addresses: [
                        'Address1',
                        'Address2'
                    ]
                },
                executors: {
                    list: [
                        {
                            firstName: 'Exec1',
                            addresses: [
                                'Address1',
                                'Address2'
                            ]
                        },
                        {
                            firstName: 'Exec2',
                            addresses: [
                                'Address1',
                                'Address2'
                            ]
                        }
                    ]
                }
            };
            let ctx = {};
            [ctx, formdata] = CopiesUk.action(ctx, formdata);
            expect(formdata).to.deep.equal({
                applicant: {},
                deceased: {},
                executors: {
                    list: [
                        {firstName: 'Exec1'},
                        {firstName: 'Exec2'}
                    ]
                }
            });
        });

        it('test formdata is unchanged when applicant, deceased and executors properties are not present', () => {
            let formdata = {};
            let ctx = {};
            [ctx, formdata] = CopiesUk.action(ctx, formdata);
            expect(formdata).to.deep.equal({});
        });

        it('clears routing flags and resets overseas copies when there are no outside assets', () => {
            const ctx = {hasAssetsOutside: false, missingAssetsOutside: true};
            const formdata = {copies: {overseas: 2}};

            CopiesUk.action(ctx, formdata);

            expect(ctx).not.to.have.property('hasAssetsOutside');
            expect(ctx).not.to.have.property('missingAssetsOutside');
            expect(formdata.copies.overseas).to.equal(0);
        });
    });
});
