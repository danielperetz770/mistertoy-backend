import { ObjectId } from 'mongodb'

import { dbService } from '../../services/db.service.js'
import { logger } from '../../services/logger.service.js'
import { utilService } from '../../services/util.service.js'

export const toyService = {
	query,
	getById,
	remove,
	add,
	update,
	addToyMsg,
	removeToyMsg,
	getLabelCounts,

}

async function query(filterBy = { txt: '' }) {
	const PAGE_SIZE = 12

	try {
		const criteria = {}

		if (filterBy.txt) {
			criteria.name = { $regex: filterBy.txt, $options: 'i' }
		}

		if (filterBy.labels.length) {
			criteria.labels = { $all: filterBy.labels }
		}

		if (filterBy.inStock !== null) {
			criteria.inStock = filterBy.inStock
		}

		if (filterBy.minPrice !== 0 || filterBy.maxPrice !== Infinity) {
			criteria.price = {}
			if (filterBy.minPrice !== 0) criteria.price.$gte = filterBy.minPrice
			if (filterBy.maxPrice !== Infinity) criteria.price.$lte = filterBy.maxPrice
		}

		const collection = await dbService.getCollection('toy')
		const toys = await collection.find(criteria)
			.skip(filterBy.pageIdx * PAGE_SIZE)
			.limit(PAGE_SIZE)
			.toArray()

		return toys
	} catch (err) {
		logger.error('cannot find toys', err)
		throw err
	}
}


async function getById(toyId) {
	try {
		const collection = await dbService.getCollection('toy')
		const toy = await collection.findOne({ _id: ObjectId.createFromHexString(toyId) })
		toy.createdAt = toy._id.getTimestamp()
		return toy
	} catch (err) {
		logger.error(`while finding toy ${toyId}`, err)
		throw err
	}
}

async function remove(toyId) {
	try {
		const collection = await dbService.getCollection('toy')
		const { deletedCount } = await collection.deleteOne({ _id: ObjectId.createFromHexString(toyId) })
		return deletedCount
	} catch (err) {
		logger.error(`cannot remove toy ${toyId}`, err)
		throw err
	}
}

async function add(toy) {
	try {
		const collection = await dbService.getCollection('toy')
		await collection.insertOne(toy)
		return toy
	} catch (err) {
		logger.error('cannot insert toy', err)
		throw err
	}
}

async function update(toy) {
	try {
		const toyToSave = {
			vendor: toy.vendor,
			price: toy.price,
		}
		const collection = await dbService.getCollection('toy')
		await collection.updateOne({ _id: ObjectId.createFromHexString(toy._id) }, { $set: toyToSave })
		return toy
	} catch (err) {
		logger.error(`cannot update toy ${toy._id}`, err)
		throw err
	}
}

async function addToyMsg(toyId, msg) {
	try {
		msg.id = utilService.makeId()

		const collection = await dbService.getCollection('toy')
		await collection.updateOne({ _id: ObjectId.createFromHexString(toyId) }, { $push: { msgs: msg } })
		return msg
	} catch (err) {
		logger.error(`cannot add toy msg ${toyId}`, err)
		throw err
	}
}

async function removeToyMsg(toyId, msgId) {
	try {
		const collection = await dbService.getCollection('toy')
		await collection.updateOne({ _id: ObjectId.createFromHexString(toyId) }, { $pull: { msgs: { id: msgId } } })
		return msgId
	} catch (err) {
		logger.error(`cannot add toy msg ${toyId}`, err)
		throw err
	}
}

async function getLabelCounts() {
	const toys = await query()

	const labelCountMap = toys.reduce((acc, toy) => {
		toy.labels.forEach(label => {
			acc[label] = (acc[label] || 0) + 1
		})
		return acc
	}, {})

	const labelCountArray = Object.entries(labelCountMap).map(
		([label, count]) => ({
			label,
			count,
		})
	)

	return labelCountArray
}