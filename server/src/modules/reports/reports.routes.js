import express from 'express'
import { generateReport,listReports,getReport,downloadReportPdf } from './reports.controller.js'
import { guard } from '../../shared/middlewares/guard.js'
import { objectIdParam } from '../../shared/middlewares/objectIdParam.js'
const r=express.Router()
r.param('id', objectIdParam)
r.post('/generate',guard(['ADMIN']),generateReport)
r.get('/',guard(['ADMIN']),listReports)
r.get('/:id/pdf',guard(['ADMIN']),downloadReportPdf)
r.get('/:id',guard(['ADMIN']),getReport)
export default r
