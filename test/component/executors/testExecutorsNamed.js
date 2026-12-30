'use strict';

const TestWrapper = require('test/util/TestWrapper');
const nock = require('nock');
const config = require('config');
const ExecutorsNames = require('app/steps/ui/executors/names');
const AnyExecutorsDied = require('app/steps/ui/executors/anyexecutorsdied');
const Equality = require('app/steps/ui/equality');
const TaskList = require('app/steps/ui/tasklist');
const testCommonContent = require('test/component/common/testCommonContent.js');
const caseTypes = require('app/utils/CaseTypes');
const orchestratorServiceUrl = config.services.orchestrator.url;
const getSelectionKeyFromPage = html => (html.match(/name="removeExecutorSelectionKey"\s+value="([^"]+)"/) || [])[1];
const getRemoveLinksFromPage = html => Array.from(
    html.matchAll(/href="(\/executor-names\/remove\/\d+\?source=[^"]+)"/g),
    match => match[1]
);

describe('executors-named', () => {
    let testWrapper, sessionData;
    const expectedNextUrlForExecNames = ExecutorsNames.getUrl();
    const expectedNextUrlForAnyExecutorsDied = AnyExecutorsDied.getUrl();
    const expectedNextUrlForEquality = Equality.getUrl();
    const expectedNextUrlForTaskList = TaskList.getUrl();

    beforeEach(() => {
        testWrapper = new TestWrapper('ExecutorsNamed');
        sessionData = {
            type: caseTypes.GOP,
            ccdCase: {
                state: 'CasePrinted',
                id: 1234567890123456
            },
            applicant: {
                'firstName': 'Bobby',
                'lastName': 'Applicant',
                'nameAsOnTheWill': 'optionYes',
                'isApplying': true,
                'isApplicant': true,
                'fullName': 'Bobby Applicant'
            },
            executors: {
                executorsNumber: 2,
                list: [
                    {
                        'fullName': 'Fred Exec One',
                        'isApplying': false
                    },
                    {
                        'fullName': 'Jeff Exec Two',
                        'isApplying': false
                    }
                ]
            }
        };
    });

    afterEach(async () => {
        nock.cleanAll();
        await testWrapper.destroy();
    });

    describe('Verify Content, Errors and Redirection', () => {
        testCommonContent.runTest('ExecutorsNamed', null, null, [], false, {type: caseTypes.GOP});

        it('test redirection to names page when selecting yes with multiple executors', (done) => {
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    const data = {executorsNamed: 'optionYes'};
                    testWrapper.testRedirect(done, data, expectedNextUrlForExecNames);
                });
        });

        it('test redirection to equality page when selecting no and applicant is sole executor', (done) => {
            sessionData.executors.list = [{'fullName': 'Bobby Applicant', 'isApplying': true, 'isApplicant': true}];
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    const data = {executorsNamed: 'optionNo'};
                    testWrapper.testRedirect(done, data, expectedNextUrlForEquality);
                });
        });

        it('test redirection to any executors died page when selecting no with additional executors', (done) => {
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    const data = {executorsNamed: 'optionNo'};
                    testWrapper.testRedirect(done, data, expectedNextUrlForAnyExecutorsDied);
                });
        });

        it('test correct content loaded on the page when lead applicant does not have an alias', (done) => {
            const contentToExclude = ['titleWithCodicil', 'hintTextWithCodicil', 'questionCheckYourAnswer'];
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    testWrapper.testContent(done, {}, contentToExclude);
                });
        });

        it('test correct content loaded on the page when lead applicant does have an alias', (done) => {
            const contentToExclude = ['titleWithCodicil', 'hintTextWithCodicil', 'questionCheckYourAnswer'];
            sessionData.executors.list[0].fullName = 'Fred Exec One';
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    testWrapper.testContent(done, {}, contentToExclude);
                });
        });

        it('test required error displayed when no answer selected after previous yes answer was saved', (done) => {
            sessionData.executors.executorsNamed = 'optionYes';
            sessionData.executors.executorName = ['Fred Exec One', 'Jeff Exec Two'];
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    const data = {};
                    testWrapper.testErrors(done, data, 'required');
                });
        });

        it('test save and close with no answer redirects to task list and preserves saved executor details', (done) => {
            sessionData.executors.executorsNamed = 'optionYes';
            sessionData.executors.executorName = ['Fred Exec One', 'Jeff Exec Two'];
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    testWrapper.agent.post('/executors-named')
                        .type('form')
                        .send({isSaveAndClose: 'true'})
                        .expect('location', expectedNextUrlForTaskList)
                        .expect(302)
                        .end(err => {
                            if (err) {
                                done(err);
                                return;
                            }
                            testWrapper.agent.get('/executors-named')
                                .expect('Content-type', /html/)
                                .end((getErr, response) => {
                                    if (getErr) {
                                        done(getErr);
                                        return;
                                    }
                                    if (!response.text.includes('Bobby Applicant') ||
                                        !response.text.includes('Jeff Exec Two')) {
                                        done(new Error('Expected saved executor details to remain visible'));
                                        return;
                                    }
                                    done();
                                });
                        });
                });
        });

        it('test required error displayed for required data', (done) => {
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    const data = {};
                    testWrapper.testErrors(done, data, 'required');
                });
        });

        it('test each additional executor remove action links to indexed confirmation route', (done) => {
            sessionData.executors.list = [
                {'fullName': 'Bobby Applicant', 'isApplying': true, 'isApplicant': true},
                {'fullName': 'Fred Exec One', 'isApplying': false},
                {'fullName': 'Jeff Exec Two', 'isApplying': false}
            ];
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    testWrapper.agent.get('/executors-named')
                        .expect('Content-type', /html/)
                        .end((err, response) => {
                            if (err) {
                                done(err);
                                return;
                            }
                            const links = getRemoveLinksFromPage(response.text);
                            if (links.length !== 2 ||
                                !links[0].startsWith('/executor-names/remove/1?source=') ||
                                !links[1].startsWith('/executor-names/remove/2?source=')) {
                                done(new Error('Expected each additional executor remove link to point to indexed confirmation route'));
                                return;
                            }
                            done();
                        });
                });
        });

        it('test remove links remain functional after unsuccessful executors-named save and are not persisted', done => {
            sessionData.ccdCase.state = 'Pending';
            sessionData.executors.list = [
                {'fullName': 'Bobby Applicant', 'isApplying': true, 'isApplicant': true},
                {'fullName': 'Fred Exec One', 'isApplying': false},
                {'fullName': 'Jeff Exec Two', 'isApplying': false}
            ];
            let removeExecutorListRefPersisted = false;
            nock(orchestratorServiceUrl)
                .post(`/forms/case/${sessionData.ccdCase.id}`, body => {
                    removeExecutorListRefPersisted = Boolean(body?.executors?.removeExecutorListRef);
                    return true;
                })
                .reply(500, {message: 'failed persist'});

            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    testWrapper.agent.post('/prepare-session-field/regId/123456').end(() => {
                        testWrapper.agent.post('/executors-named')
                            .type('form')
                            .send({executorsNamed: 'optionYes'})
                            .expect(200)
                            .end((postErr, postResponse) => {
                                if (postErr) {
                                    done(postErr);
                                    return;
                                }
                                if (removeExecutorListRefPersisted) {
                                    done(new Error('Expected removeExecutorListRef to stay out of persisted payload'));
                                    return;
                                }
                                const links = getRemoveLinksFromPage(postResponse.text);
                                if (links.length !== 2 ||
                                    links.some(link => link.includes('source=undefined'))) {
                                    done(new Error('Expected rendered remove links to remain usable after save failure'));
                                    return;
                                }
                                testWrapper.agent.get(links[1])
                                    .expect(200)
                                    .end((confirmErr, confirmResponse) => {
                                        if (confirmErr) {
                                            done(confirmErr);
                                            return;
                                        }
                                        if (!confirmResponse.text.includes('Jeff Exec Two')) {
                                            done(new Error('Expected remove confirmation to open for selected executor'));
                                            return;
                                        }
                                        done();
                                    });
                            });
                    });
                });
        });
    });
});

describe('remove-executor', () => {
    let testWrapper;
    let sessionData;
    const expectedNextUrl = '/executors-named';

    beforeEach(() => {
        testWrapper = new TestWrapper('ExecutorsNamed');
        sessionData = {
            type: caseTypes.GOP,
            ccdCase: {
                state: 'CasePrinted',
                id: 1234567890123456
            },
            applicant: {
                firstName: 'Bobby',
                lastName: 'Applicant',
                nameAsOnTheWill: 'optionYes',
                isApplying: true,
                isApplicant: true,
                fullName: 'Bobby Applicant'
            },
            executors: {
                executorsNamed: 'optionYes',
                executorsNumber: 3,
                list: [
                    {'fullName': 'Bobby Applicant', 'isApplying': true, 'isApplicant': true},
                    {'fullName': 'Fred Exec One', 'isApplying': false},
                    {'fullName': 'Jeff Exec Two', 'isApplying': false}
                ]
            }
        };
    });

    afterEach(async () => {
        nock.cleanAll();
        await testWrapper.destroy();
    });

    const prepareAndGetRemoveLinks = done => {
        testWrapper.agent.post('/prepare-session/form')
            .send(sessionData)
            .end(() => {
                testWrapper.agent.get('/executors-named')
                    .expect('Content-type', /html/)
                    .end((err, response) => {
                        if (err) {
                            done(err);
                            return;
                        }
                        done(null, getRemoveLinksFromPage(response.text));
                    });
            });
    };

    it('test remove links are rendered for additional executors only', done => {
        prepareAndGetRemoveLinks((err, links) => {
            if (err) {
                done(err);
                return;
            }
            if (links.length !== 2 ||
                !links[0].startsWith('/executor-names/remove/1?source=') ||
                !links[1].startsWith('/executor-names/remove/2?source=')) {
                done(new Error('Expected remove links only for additional executors with source references'));
                return;
            }
            done();
        });
    });

    it('test remove confirmation page displays selected executor name', done => {
        prepareAndGetRemoveLinks((err, links) => {
            if (err) {
                done(err);
                return;
            }
            testWrapper.agent.get(links[1])
                .expect('Content-type', /html/)
                .expect(200)
                .end((getErr, response) => {
                    if (getErr) {
                        done(getErr);
                        return;
                    }
                    if (!response.text.includes('Jeff Exec Two')) {
                        done(new Error('Expected selected executor name on confirmation page'));
                        return;
                    }
                    done();
                });
        });
    });

    it('test language switch keeps selected executor confirmation in both directions', done => {
        prepareAndGetRemoveLinks((err, links) => {
            if (err) {
                done(err);
                return;
            }
            const removeUrl = links[1];
            const removePath = removeUrl.split('?')[0];
            testWrapper.agent.get(removeUrl).expect(200).end((getErr, getResponse) => {
                if (getErr) {
                    done(getErr);
                    return;
                }
                if (!getResponse.text.includes('Jeff Exec Two') || !getSelectionKeyFromPage(getResponse.text)) {
                    done(new Error('Expected selected executor confirmation in English'));
                    return;
                }
                testWrapper.agent.get(`${removePath}?lng=cy`).expect(200).end((cyErr, cyResponse) => {
                    if (cyErr) {
                        done(cyErr);
                        return;
                    }
                    if (!cyResponse.text.includes('Jeff Exec Two') || !getSelectionKeyFromPage(cyResponse.text)) {
                        done(new Error('Expected selected executor confirmation in Welsh'));
                        return;
                    }
                    testWrapper.agent.get(`${removePath}?lng=en`).expect(200).end((enErr, enResponse) => {
                        if (enErr) {
                            done(enErr);
                            return;
                        }
                        if (!enResponse.text.includes('Jeff Exec Two') || !getSelectionKeyFromPage(enResponse.text)) {
                            done(new Error('Expected selected executor confirmation after switching back to English'));
                            return;
                        }
                        done();
                    });
                });
            });
        });
    });

    it('test selecting no leaves list unchanged', done => {
        prepareAndGetRemoveLinks((err, links) => {
            if (err) {
                done(err);
                return;
            }
            const removeUrl = links[1];
            testWrapper.agent.get(removeUrl).expect(200).end((getErr, getResponse) => {
                if (getErr) {
                    done(getErr);
                    return;
                }
                const key = getSelectionKeyFromPage(getResponse.text);
                testWrapper.agent.post(removeUrl)
                    .type('form')
                    .send({removeExecutor: 'optionNo', removeExecutorSelectionKey: key})
                    .expect('location', expectedNextUrl)
                    .expect(302)
                    .end(postErr => {
                        if (postErr) {
                            done(postErr);
                            return;
                        }
                        testWrapper.agent.get('/executors-named')
                            .expect('Content-type', /html/)
                            .end((finalErr, response) => {
                                if (finalErr) {
                                    done(finalErr);
                                    return;
                                }
                                if (!response.text.includes('Fred Exec One') || !response.text.includes('Jeff Exec Two')) {
                                    done(new Error('Expected executors unchanged after selecting No'));
                                    return;
                                }
                                done();
                            });
                    });
            });
        });
    });

    it('test selecting yes removes only selected executor', done => {
        prepareAndGetRemoveLinks((err, links) => {
            if (err) {
                done(err);
                return;
            }
            const removeUrl = links[1];
            testWrapper.agent.get(removeUrl).expect(200).end((getErr, getResponse) => {
                if (getErr) {
                    done(getErr);
                    return;
                }
                const key = getSelectionKeyFromPage(getResponse.text);
                testWrapper.agent.post(removeUrl)
                    .type('form')
                    .send({removeExecutor: 'optionYes', removeExecutorSelectionKey: key})
                    .expect('location', expectedNextUrl)
                    .expect(302)
                    .end(postErr => {
                        if (postErr) {
                            done(postErr);
                            return;
                        }
                        testWrapper.agent.get('/executors-named')
                            .expect('Content-type', /html/)
                            .end((finalErr, response) => {
                                if (finalErr) {
                                    done(finalErr);
                                    return;
                                }
                                if (!response.text.includes('Fred Exec One') || response.text.includes('Jeff Exec Two')) {
                                    done(new Error('Expected only selected executor to be removed'));
                                    return;
                                }
                                done();
                            });
                    });
            });
        });
    });

    it('test stale confirmation from another application is rejected', done => {
        const appA = JSON.parse(JSON.stringify(sessionData));
        appA.ccdCase.id = 1111111111111111;
        appA.executors.list = [
            {'fullName': 'Bobby Applicant', 'isApplying': true, 'isApplicant': true},
            {'fullName': 'Alex Executor', 'isApplying': false}
        ];
        const appB = JSON.parse(JSON.stringify(sessionData));
        appB.ccdCase.id = 2222222222222222;
        appB.executors.list = [
            {'fullName': 'Bobby Applicant', 'isApplying': true, 'isApplicant': true},
            {'fullName': 'Alex Executor', 'isApplying': false}
        ];

        testWrapper.agent.post('/prepare-session/form').send(appA).end(() => {
            testWrapper.agent.get('/executors-named').end((listAErr, listAResponse) => {
                if (listAErr) {
                    done(listAErr);
                    return;
                }
                const appALink = getRemoveLinksFromPage(listAResponse.text)[0];
                testWrapper.agent.get(appALink).end((confirmErr, confirmResponse) => {
                    if (confirmErr) {
                        done(confirmErr);
                        return;
                    }
                    const appAKey = getSelectionKeyFromPage(confirmResponse.text);
                    testWrapper.agent.post('/prepare-session/form').send(appB).end(() => {
                        testWrapper.agent.post(appALink)
                            .type('form')
                            .send({removeExecutor: 'optionYes', removeExecutorSelectionKey: appAKey})
                            .expect(200)
                            .end((submitErr, submitResponse) => {
                                if (submitErr) {
                                    done(submitErr);
                                    return;
                                }
                                if (!submitResponse.text.includes('problem with the executor you are trying to remove')) {
                                    done(new Error('Expected stale cross-application confirmation to be rejected'));
                                    return;
                                }
                                testWrapper.agent.get('/executors-named')
                                    .expect('Content-type', /html/)
                                    .end((finalErr, finalResponse) => {
                                        if (finalErr) {
                                            done(finalErr);
                                            return;
                                        }
                                        if (!finalResponse.text.includes('Alex Executor')) {
                                            done(new Error('Expected application B executor list unchanged'));
                                            return;
                                        }
                                        done();
                                    });
                            });
                    });
                });
            });
        });
    });

    it('test failed persistence shows recovery content without actionable form', done => {
        sessionData.ccdCase.state = 'Pending';
        nock(orchestratorServiceUrl)
            .post(`/forms/case/${sessionData.ccdCase.id}`)
            .reply(500, {message: 'failed persist'});

        testWrapper.agent.post('/prepare-session/form').send(sessionData).end(() => {
            testWrapper.agent.post('/prepare-session-field/regId/123456').end(() => {
                testWrapper.agent.get('/executors-named').end((listErr, listResponse) => {
                    if (listErr) {
                        done(listErr);
                        return;
                    }
                    const removeUrl = getRemoveLinksFromPage(listResponse.text)[0];
                    testWrapper.agent.get(removeUrl).end((confirmErr, confirmResponse) => {
                        if (confirmErr) {
                            done(confirmErr);
                            return;
                        }
                        const key = getSelectionKeyFromPage(confirmResponse.text);
                        testWrapper.agent.post(removeUrl)
                            .type('form')
                            .send({removeExecutor: 'optionYes', removeExecutorSelectionKey: key})
                            .expect(200)
                            .end((postErr, postResponse) => {
                                if (postErr) {
                                    done(postErr);
                                    return;
                                }
                                if (!postResponse.text.includes('My applications') ||
                                    postResponse.text.includes('name="removeExecutor"') ||
                                    postResponse.text.includes('name="removeExecutorSelectionKey"')) {
                                    done(new Error('Expected recovery mode content and no actionable confirmation form'));
                                    return;
                                }
                                testWrapper.agent.get('/executors-named')
                                    .expect('location', '/dashboard')
                                    .expect(302)
                                    .end(redirectErr => {
                                        if (redirectErr) {
                                            done(redirectErr);
                                            return;
                                        }
                                        const reopenedApplication = JSON.parse(JSON.stringify(sessionData));
                                        reopenedApplication.ccdCase.state = 'CasePrinted';
                                        reopenedApplication.executors.list = [
                                            {'fullName': 'Bobby Applicant', 'isApplying': true, 'isApplicant': true},
                                            {'fullName': 'Fred Exec One', 'isApplying': false},
                                            {'fullName': 'Jeff Exec Two', 'isApplying': false}
                                        ];
                                        reopenedApplication.executors.executorsNumber = 3;
                                        reopenedApplication.declaration = {declarationCheckbox: 'true'};
                                        nock(orchestratorServiceUrl)
                                            .get(`/forms/case/${sessionData.ccdCase.id}`)
                                            .query({probateType: 'GOP'})
                                            .reply(200, reopenedApplication);
                                        testWrapper.agent.get(`/get-case/${sessionData.ccdCase.id}?caseType=GOP`)
                                            .expect('location', '/task-list')
                                            .expect(302)
                                            .end(reloadErr => {
                                                if (reloadErr) {
                                                    done(reloadErr);
                                                    return;
                                                }
                                                testWrapper.agent.post('/prepare-session/form')
                                                    .send(reopenedApplication)
                                                    .end(() => {
                                                        testWrapper.agent.post('/prepare-session-field')
                                                            .send({regId: ''})
                                                            .end(() => {
                                                                const freshRef = 'fresh-list-ref';
                                                                testWrapper.agent.post('/prepare-session-field')
                                                                    .send({
                                                                        removeExecutorListContext: {
                                                                            caseId: sessionData.ccdCase.id,
                                                                            removeExecutorListRef: freshRef
                                                                        }
                                                                    })
                                                                    .end(() => {
                                                                        testWrapper.agent.get(`/executor-names/remove/2?source=${freshRef}`)
                                                                            .end((freshErr, freshResponse) => {
                                                                                if (freshErr) {
                                                                                    done(freshErr);
                                                                                    return;
                                                                                }
                                                                                if (freshResponse.status !== 302 || freshResponse.headers.location !== '/task-list') {
                                                                                    done(new Error(`Expected reopened journey to continue via task list, got ${freshResponse.status} ${freshResponse.headers.location || ''}`));
                                                                                    return;
                                                                                }
                                                                                done();
                                                                            });
                                                                    });
                                                            });
                                                    });
                                            });
                                    });
                            });
                    });
                });
            });
        });
    });

    it('test uncertain save blocks stale second-tab submission from writing data', done => {
        sessionData.ccdCase.state = 'Pending';
        nock(orchestratorServiceUrl)
            .post(`/forms/case/${sessionData.ccdCase.id}`)
            .replyWithError('connection reset by peer');

        testWrapper.agent.post('/prepare-session/form').send(sessionData).end(() => {
            testWrapper.agent.post('/prepare-session-field/regId/123456').end(() => {
                testWrapper.agent.get('/executors-named').end((listErr, listResponse) => {
                    if (listErr) {
                        done(listErr);
                        return;
                    }
                    const removeUrl = getRemoveLinksFromPage(listResponse.text)[0];
                    testWrapper.agent.get(removeUrl).end((confirmErr, confirmResponse) => {
                        if (confirmErr) {
                            done(confirmErr);
                            return;
                        }
                        const key = getSelectionKeyFromPage(confirmResponse.text);
                        testWrapper.agent.post(removeUrl)
                            .type('form')
                            .send({removeExecutor: 'optionYes', removeExecutorSelectionKey: key})
                            .expect(200)
                            .end((failedSaveErr) => {
                                if (failedSaveErr) {
                                    done(failedSaveErr);
                                    return;
                                }
                                const staleWriteScope = nock(orchestratorServiceUrl)
                                    .post(`/forms/case/${sessionData.ccdCase.id}`)
                                    .reply(200, sessionData);
                                testWrapper.agent.post('/executors-named')
                                    .type('form')
                                    .send({executorsNamed: 'optionYes'})
                                    .expect(200)
                                    .end((stalePostErr, stalePostResponse) => {
                                        if (stalePostErr) {
                                            done(stalePostErr);
                                            return;
                                        }
                                        if (staleWriteScope.isDone()) {
                                            done(new Error('Expected stale second-tab submission to be blocked from persisting'));
                                            return;
                                        }
                                        done();
                                    });
                            });
                    });
                });
            });
        });
    });
});
