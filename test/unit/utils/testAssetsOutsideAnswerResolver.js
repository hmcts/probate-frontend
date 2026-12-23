'use strict';

const expect = require('chai').expect;
const AssetsOutsideAnswerResolver = require('app/utils/AssetsOutsideAnswerResolver');

describe('AssetsOutsideAnswerResolver', () => {
    describe('resolve()', () => {
        it('prefers the canonical IHT answer when both fields conflict', () => {
            const formdata = {
                iht: {assetsOutside: 'optionNo'},
                assets: {assetsoverseas: 'optionYes'}
            };

            expect(AssetsOutsideAnswerResolver.resolve(formdata)).to.equal('optionNo');
        });

        it('falls back to the legacy answer when the canonical answer is missing', () => {
            const formdata = {assets: {assetsoverseas: 'optionYes'}};

            expect(AssetsOutsideAnswerResolver.resolve(formdata)).to.equal('optionYes');
        });

        it('normalises boolean answers from either field', () => {
            expect(AssetsOutsideAnswerResolver.resolve({iht: {assetsOutside: true}})).to.equal('optionYes');
            expect(AssetsOutsideAnswerResolver.resolve({assets: {assetsoverseas: false}})).to.equal('optionNo');
        });

        it('returns null when neither field contains an answer', () => {
            expect(AssetsOutsideAnswerResolver.resolve({})).to.equal(null);
        });
    });
});
