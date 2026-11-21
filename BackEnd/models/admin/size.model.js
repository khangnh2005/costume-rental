const mongoose = require('mongoose');

const sizeSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            unique: true
        },
        description: {
            type: String,
            default: ""
        },
        deleted: {
            type: Boolean,
            default: false
        }
    },
    { timestamps: true }
);

// Tối ưu hóa truy vấn MongoDB (Index)
sizeSchema.index({ deleted: 1 });

module.exports = mongoose.model('Size', sizeSchema, 'size');