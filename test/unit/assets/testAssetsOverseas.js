'use strict';

const initSteps = require('app/core/initSteps');
const expect = require('chai').expect;
const steps = initSteps([`${__dirname}/../../../app/steps/action/`, `${__dirname}/../../../app/steps/ui`]);
const AssetsOverseas = steps.AssetsOverseas;

describe('AssetsOutside', () => {
    describe('getUrl()', () => {
        it('should return the correct url', (done) => {
            const url = AssetsOverseas.constructor.getUrl();
            expect(url).to.equal('/assets-overseas');
            done();
        });
    });

    describe('getContextData()', () => {
        let ctx;
        let req;

        it('should return the context with the deceased name', (done) => {
            req = {
                method: 'GET',
                session: {
                    form: {
                        assets: {
                            assetsoverseas: 'optionYes'
                        },
                    deceased: {
                        firstName: 'John',
                        lastName: 'Doe'
                    }
                }
            }
        };

            ctx = AssetsOverseas.getContextData(req);
            expect(ctx.deceasedName).to.equal('John Doe');
            expect(ctx.assetsoverseas).to.equal('optionYes');
            done();
        });

        it('should preserve an existing legacy answer in the GET context', () => {
            const req = {
                method: 'GET',
                session: {
                    form: {
                        iht: {assetsOutside: 'optionYes'},
                        assets: {assetsoverseas: 'optionNo'},
                        deceased: {firstName: 'John', lastName: 'Doe'}
                    }
                },
                body: {}
            };

            const ctx = AssetsOverseas.getContextData(req);

            expect(ctx.assetsoverseas).to.equal('optionNo');
        });
    });

    describe('nextStepOptions()', () => {
        it('should return the correct options', (done) => {
            const nextStepOptions = AssetsOverseas.nextStepOptions();
            expect(nextStepOptions).to.deep.equal({
                options: [{
                    key: 'assetsoverseas',
                    value: 'optionYes',
                    choice: 'assetsoverseas'
                }]
            });
            done();
        });
    });

    describe('action()', () => {
        it('test that context variables are removed and empty object returned', () => {
            let formdata = {};
            let ctx = {
                deceasedName: 'Dee Ceased'
            };
            [ctx, formdata] = AssetsOverseas.action(ctx, formdata);
            expect(ctx).to.deep.equal({});
        });

        it('should reset overseas copies to zero when assets overseas is set to No', () => {
            let formdata = {
                copies: {
                    overseas: 3
                }
            };
            let ctx = {
                deceasedName: 'Dee Ceased',
                assetsoverseas: 'optionNo'
            };
            [ctx, formdata] = AssetsOverseas.action(ctx, formdata);
            expect(formdata.copies.overseas).to.equal(0);
            expect(formdata.iht.assetsOutside).to.equal('optionNo');
            expect(formdata.assets).to.equal(undefined);
            expect(formdata.copies.askedAssetsOverseasInCopies).to.equal(true);
        });

            it('should persist the canonical answer and clear legacy mirror', () => {
                const formdata = {
                    assets: {assetsoverseas: 'optionNo'}
                };
            const ctx = {assetsoverseas: 'optionYes'};

            AssetsOverseas.action(ctx, formdata);

            expect(formdata.iht.assetsOutside).to.equal('optionYes');
                expect(formdata.assets).to.exist;
                expect(formdata.assets.assetsoverseas).to.equal(undefined);
                expect(formdata.copies.askedAssetsOverseasInCopies).to.equal(true);
        });
    });
});
